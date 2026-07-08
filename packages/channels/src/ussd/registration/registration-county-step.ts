import type { LocationSearchService } from "@godai/platform-kernel";
import type { UssdHandlerContext, UssdHandlerResult } from "../ussd-engine.js";
import type { UssdSessionState } from "../ussd-session-store.js";
import {
  SCREEN4_COUNTY_PROMPT,
  SCREEN5_SUBCOUNTY_PROMPT,
  truncateUssdPrompt,
  withInvalidPrefix,
} from "./prompts.js";

type CountyPhase = "entry" | "confirm" | "pick" | "no_match" | "browse";

function getCountyPhase(session: UssdSessionState): CountyPhase {
  const phase = session.context.countyPhase;
  return typeof phase === "string" ? (phase as CountyPhase) : "entry";
}

function setCountyPhase(session: UssdSessionState, phase: CountyPhase): UssdSessionState {
  return {
    ...session,
    context: { ...session.context, countyPhase: phase },
  };
}

function confirmPrompt(label: string): string {
  return truncateUssdPrompt(`${label} County?\n1. Yes\n2. No, try again`);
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

function advanceToScreen5(session: UssdSessionState, countyId: number): UssdHandlerResult {
  return {
    valid: true,
    outbound: { message: SCREEN5_SUBCOUNTY_PROMPT, continueSession: true },
    session: {
      ...session,
      screen: 5,
      context: {
        ...session.context,
        countyId,
        countyPhase: undefined,
        pendingCountyId: undefined,
        pendingCountyLabel: undefined,
        pickOptions: undefined,
        subcountyPhase: "entry",
        locationPage: 0,
      },
    },
  };
}

function toPickOptions(matches: { id: number }[]): number[] {
  return matches.map((match) => match.id);
}

export async function handleCountyStep(
  ctx: UssdHandlerContext,
  locations: LocationSearchService
): Promise<UssdHandlerResult> {
  const session = setCountyPhase(ctx.session, getCountyPhase(ctx.session));
  const phase = getCountyPhase(session);

  if (phase === "entry") {
    if (ctx.input === "") {
      return {
        valid: true,
        outbound: { message: SCREEN4_COUNTY_PROMPT, continueSession: true },
        session,
      };
    }

    const result = await locations.searchCounty(ctx.input);

    if (result.kind === "none") {
      return {
        valid: true,
        outbound: { message: noMatchPrompt(), continueSession: true },
        session: setCountyPhase(
          { ...session, context: { ...session.context, locationPage: 0 } },
          "no_match"
        ),
      };
    }

    if (result.kind === "single") {
      const match = result.matches[0]!;
      return {
        valid: true,
        outbound: { message: confirmPrompt(match.label), continueSession: true },
        session: setCountyPhase(
          {
            ...session,
            context: {
              ...session.context,
              pendingCountyId: match.id,
              pendingCountyLabel: match.label,
            },
          },
          "confirm"
        ),
      };
    }

    const hasMore = result.kind === "refine";
    return {
      valid: true,
      outbound: { message: formatPickList(result.matches, hasMore), continueSession: true },
      session: setCountyPhase(
        {
          ...session,
          context: {
            ...session.context,
            pickOptions: toPickOptions(result.matches),
            locationSearch: ctx.input,
          },
        },
        "pick"
      ),
    };
  }

  if (phase === "confirm") {
    const pendingId = session.context.pendingCountyId;
    const pendingLabel =
      typeof session.context.pendingCountyLabel === "string"
        ? session.context.pendingCountyLabel
        : "";

    if (typeof pendingId !== "number") {
      return {
        valid: true,
        outbound: { message: SCREEN4_COUNTY_PROMPT, continueSession: true },
        session: setCountyPhase(session, "entry"),
      };
    }

    if (ctx.input === "1") {
      return advanceToScreen5(session, pendingId);
    }
    if (ctx.input === "2") {
      return {
        valid: true,
        outbound: { message: SCREEN4_COUNTY_PROMPT, continueSession: true },
        session: setCountyPhase(
          {
            ...session,
            context: {
              ...session.context,
              pendingCountyId: undefined,
              pendingCountyLabel: undefined,
            },
          },
          "entry"
        ),
      };
    }

    return {
      valid: false,
      outbound: { message: withInvalidPrefix(confirmPrompt(pendingLabel)), continueSession: true },
      session,
    };
  }

  if (phase === "pick") {
    const options = session.context.pickOptions;
    if (!Array.isArray(options)) {
      return {
        valid: true,
        outbound: { message: SCREEN4_COUNTY_PROMPT, continueSession: true },
        session: setCountyPhase(session, "entry"),
      };
    }

    if (ctx.input === "7") {
      return {
        valid: true,
        outbound: { message: SCREEN4_COUNTY_PROMPT, continueSession: true },
        session: setCountyPhase(
          {
            ...session,
            context: { ...session.context, pickOptions: undefined },
          },
          "entry"
        ),
      };
    }

    const pickIndex = Number.parseInt(ctx.input, 10);
    if (!Number.isNaN(pickIndex) && pickIndex >= 1 && pickIndex <= options.length) {
      const countyId = options[pickIndex - 1] as number;
      return advanceToScreen5(session, countyId);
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
        outbound: { message: SCREEN4_COUNTY_PROMPT, continueSession: true },
        session: setCountyPhase(session, "entry"),
      };
    }
    if (ctx.input === "2") {
      const page =
        typeof session.context.locationPage === "number" ? session.context.locationPage : 0;
      const browse = await locations.browseCounties(page);
      return {
        valid: true,
        outbound: {
          message: formatBrowseList(browse.matches, browse.hasMore),
          continueSession: true,
        },
        session: setCountyPhase(
          {
            ...session,
            context: {
              ...session.context,
              locationPage: page,
              pickOptions: toPickOptions(browse.matches),
            },
          },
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
    const browse = await locations.browseCounties(nextPage);
    if (browse.kind === "none") {
      return {
        valid: true,
        outbound: { message: SCREEN4_COUNTY_PROMPT, continueSession: true },
        session: setCountyPhase(
          { ...session, context: { ...session.context, locationPage: 0 } },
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
      session: setCountyPhase(
        {
          ...session,
          context: {
            ...session.context,
            locationPage: nextPage,
            pickOptions: toPickOptions(browse.matches),
          },
        },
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
    const countyId = options[pickIndex - 1] as number;
    return advanceToScreen5(session, countyId);
  }

  const browse = await locations.browseCounties(page);
  return {
    valid: false,
    outbound: {
      message: withInvalidPrefix(formatBrowseList(browse.matches, browse.hasMore)),
      continueSession: true,
    },
    session,
  };
}
