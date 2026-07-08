import type { LocationSearchResult, LocationSearchService } from "@godai/platform-kernel";
import type { UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import type { UssdSessionState } from "../ussd-session-store.js";
import { truncateUssdPrompt, withInvalidPrefix } from "./prompts.js";

type LocationPhase = "entry" | "confirm" | "pick" | "no_match" | "browse";

export interface ScopedLocationStepConfig {
  phaseKey: string;
  resultIdKey: string;
  parentIdKey: string;
  entryPrompt: string;
  nextScreen: number;
  nextPrompt: string;
  nextPhaseKey?: string;
  levelLabel: string;
  search: (
    locations: LocationSearchService,
    parentId: number,
    input: string
  ) => Promise<LocationSearchResult>;
  browse: (
    locations: LocationSearchService,
    parentId: number,
    page: number
  ) => Promise<LocationSearchResult>;
}

function getPhase(session: UssdSessionState, phaseKey: string): LocationPhase {
  const phase = session.context[phaseKey];
  return typeof phase === "string" ? (phase as LocationPhase) : "entry";
}

function setPhase(
  session: UssdSessionState,
  phaseKey: string,
  phase: LocationPhase
): UssdSessionState {
  return {
    ...session,
    context: { ...session.context, [phaseKey]: phase },
  };
}

function getParentId(session: UssdSessionState, parentIdKey: string): number | null {
  const value = session.context[parentIdKey];
  return typeof value === "number" ? value : null;
}

function confirmPrompt(label: string, levelLabel: string): string {
  return truncateUssdPrompt(`${label} ${levelLabel}?\n1. Yes\n2. No, try again`);
}

function noMatchPrompt(): string {
  return truncateUssdPrompt("No match.\n1. Try again\n2. Browse list");
}

function formatPickList(matches: { label: string }[], hasMore: boolean): string {
  const lines = matches.map((match, index) => `${index + 1}. ${match.label}`);
  if (hasMore) {
    lines.push("7. Refine search");
  }
  return truncateUssdPrompt(lines.join("\n"));
}

function formatBrowseList(matches: { label: string }[], hasMore: boolean): string {
  const lines = matches.map((match, index) => `${index + 1}. ${match.label}`);
  if (hasMore) {
    lines.push("7. More...");
  }
  return truncateUssdPrompt(lines.join("\n"));
}

function toPickOptions(matches: { id: number }[]): number[] {
  return matches.map((match) => match.id);
}

function advanceToNextLevel(
  session: UssdSessionState,
  config: ScopedLocationStepConfig,
  resultId: number
): UssdHandlerResult {
  const context: UssdSessionState["context"] = {
    ...session.context,
    [config.resultIdKey]: resultId,
    [config.phaseKey]: undefined,
    pendingLocationId: undefined,
    pendingLocationLabel: undefined,
    pickOptions: undefined,
  };

  if (config.nextPhaseKey) {
    context[config.nextPhaseKey] = "entry";
    context.locationPage = 0;
  }

  return {
    valid: true,
    outbound: { message: config.nextPrompt, continueSession: true },
    session: {
      ...session,
      screen: config.nextScreen,
      context,
    },
  };
}

export async function handleScopedLocationStep(
  ctx: UssdHandlerContext,
  locations: LocationSearchService,
  config: ScopedLocationStepConfig
): Promise<UssdHandlerResult> {
  const parentId = getParentId(ctx.session, config.parentIdKey);
  if (parentId === null) {
    return {
      valid: true,
      outbound: { message: config.entryPrompt, continueSession: true },
      session: setPhase(ctx.session, config.phaseKey, "entry"),
    };
  }

  const session = setPhase(ctx.session, config.phaseKey, getPhase(ctx.session, config.phaseKey));
  const phase = getPhase(session, config.phaseKey);

  if (phase === "entry") {
    if (ctx.input === "") {
      return {
        valid: true,
        outbound: { message: config.entryPrompt, continueSession: true },
        session,
      };
    }

    const result = await config.search(locations, parentId, ctx.input);

    if (result.kind === "none") {
      return {
        valid: true,
        outbound: { message: noMatchPrompt(), continueSession: true },
        session: setPhase(
          { ...session, context: { ...session.context, locationPage: 0 } },
          config.phaseKey,
          "no_match"
        ),
      };
    }

    if (result.kind === "single") {
      const match = result.matches[0]!;
      return {
        valid: true,
        outbound: {
          message: confirmPrompt(match.label, config.levelLabel),
          continueSession: true,
        },
        session: setPhase(
          {
            ...session,
            context: {
              ...session.context,
              pendingLocationId: match.id,
              pendingLocationLabel: match.label,
            },
          },
          config.phaseKey,
          "confirm"
        ),
      };
    }

    const hasMore = result.kind === "refine";
    return {
      valid: true,
      outbound: { message: formatPickList(result.matches, hasMore), continueSession: true },
      session: setPhase(
        {
          ...session,
          context: {
            ...session.context,
            pickOptions: toPickOptions(result.matches),
            locationSearch: ctx.input,
          },
        },
        config.phaseKey,
        "pick"
      ),
    };
  }

  if (phase === "confirm") {
    const pendingId = session.context.pendingLocationId;
    const pendingLabel =
      typeof session.context.pendingLocationLabel === "string"
        ? session.context.pendingLocationLabel
        : "";

    if (typeof pendingId !== "number") {
      return {
        valid: true,
        outbound: { message: config.entryPrompt, continueSession: true },
        session: setPhase(session, config.phaseKey, "entry"),
      };
    }

    if (ctx.input === "1") {
      return advanceToNextLevel(session, config, pendingId);
    }
    if (ctx.input === "2") {
      return {
        valid: true,
        outbound: { message: config.entryPrompt, continueSession: true },
        session: setPhase(
          {
            ...session,
            context: {
              ...session.context,
              pendingLocationId: undefined,
              pendingLocationLabel: undefined,
            },
          },
          config.phaseKey,
          "entry"
        ),
      };
    }

    return {
      valid: false,
      outbound: {
        message: withInvalidPrefix(confirmPrompt(pendingLabel, config.levelLabel)),
        continueSession: true,
      },
      session,
    };
  }

  if (phase === "pick") {
    const options = session.context.pickOptions;
    if (!Array.isArray(options)) {
      return {
        valid: true,
        outbound: { message: config.entryPrompt, continueSession: true },
        session: setPhase(session, config.phaseKey, "entry"),
      };
    }

    if (ctx.input === "7") {
      return {
        valid: true,
        outbound: { message: config.entryPrompt, continueSession: true },
        session: setPhase(
          {
            ...session,
            context: { ...session.context, pickOptions: undefined },
          },
          config.phaseKey,
          "entry"
        ),
      };
    }

    const pickIndex = Number.parseInt(ctx.input, 10);
    if (!Number.isNaN(pickIndex) && pickIndex >= 1 && pickIndex <= options.length) {
      const locationId = options[pickIndex - 1] as number;
      return advanceToNextLevel(session, config, locationId);
    }

    return {
      valid: false,
      outbound: {
        message: withInvalidPrefix("Pick a number from the list."),
        continueSession: true,
      },
      session,
    };
  }

  if (phase === "no_match") {
    if (ctx.input === "1") {
      return {
        valid: true,
        outbound: { message: config.entryPrompt, continueSession: true },
        session: setPhase(session, config.phaseKey, "entry"),
      };
    }
    if (ctx.input === "2") {
      const page =
        typeof session.context.locationPage === "number" ? session.context.locationPage : 0;
      const browse = await config.browse(locations, parentId, page);
      return {
        valid: true,
        outbound: {
          message: formatBrowseList(browse.matches, browse.hasMore),
          continueSession: true,
        },
        session: setPhase(
          {
            ...session,
            context: {
              ...session.context,
              locationPage: page,
              pickOptions: toPickOptions(browse.matches),
            },
          },
          config.phaseKey,
          "browse"
        ),
      };
    }

    return {
      valid: false,
      outbound: { message: withInvalidPrefix(noMatchPrompt()), continueSession: true },
      session,
    };
  }

  const options = session.context.pickOptions;
  const page = typeof session.context.locationPage === "number" ? session.context.locationPage : 0;

  if (ctx.input === "7") {
    const nextPage = page + 1;
    const browse = await config.browse(locations, parentId, nextPage);
    if (browse.kind === "none") {
      return {
        valid: true,
        outbound: { message: config.entryPrompt, continueSession: true },
        session: setPhase(
          { ...session, context: { ...session.context, locationPage: 0 } },
          config.phaseKey,
          "entry"
        ),
      };
    }
    return {
      valid: true,
      outbound: {
        message: formatBrowseList(browse.matches, browse.hasMore),
        continueSession: true,
      },
      session: setPhase(
        {
          ...session,
          context: {
            ...session.context,
            locationPage: nextPage,
            pickOptions: toPickOptions(browse.matches),
          },
        },
        config.phaseKey,
        "browse"
      ),
    };
  }

  const pickIndex = Number.parseInt(ctx.input, 10);
  if (
    Array.isArray(options) &&
    !Number.isNaN(pickIndex) &&
    pickIndex >= 1 &&
    pickIndex <= options.length
  ) {
    const locationId = options[pickIndex - 1] as number;
    return advanceToNextLevel(session, config, locationId);
  }

  const browse = await config.browse(locations, parentId, page);
  return {
    valid: false,
    outbound: {
      message: withInvalidPrefix(formatBrowseList(browse.matches, browse.hasMore)),
      continueSession: true,
    },
    session,
  };
}

import {
  SCREEN5_SUBCOUNTY_PROMPT,
  SCREEN6_WARD_PROMPT,
  SCREEN7_USER_TYPE_PROMPT,
} from "./prompts.js";

export const SUBCOUNTY_STEP_CONFIG: Omit<ScopedLocationStepConfig, "search" | "browse"> = {
  phaseKey: "subcountyPhase",
  resultIdKey: "subcountyId",
  parentIdKey: "countyId",
  entryPrompt: SCREEN5_SUBCOUNTY_PROMPT,
  nextScreen: 6,
  nextPrompt: SCREEN6_WARD_PROMPT,
  nextPhaseKey: "wardPhase",
  levelLabel: "Sub-county",
};

export const WARD_STEP_CONFIG: Omit<ScopedLocationStepConfig, "search" | "browse"> = {
  phaseKey: "wardPhase",
  resultIdKey: "wardId",
  parentIdKey: "subcountyId",
  entryPrompt: SCREEN6_WARD_PROMPT,
  nextScreen: 7,
  nextPrompt: SCREEN7_USER_TYPE_PROMPT,
  levelLabel: "Ward",
};
