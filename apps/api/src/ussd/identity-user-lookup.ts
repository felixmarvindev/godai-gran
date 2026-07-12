import { NotFoundError, type IdentityService } from "@godai/platform-kernel";
import type { UssdUserLookup } from "@godai/channels";

/** Bridge IdentityService to USSD entry routing without throwing on missing users. */
export function createIdentityUssdUserLookup(identity: IdentityService): UssdUserLookup {
  return {
    async findByMsisdn(msisdn: string) {
      try {
        const user = await identity.getByMsisdn(msisdn);
        return { id: user.id, fullName: user.fullName };
      } catch (error) {
        if (error instanceof NotFoundError) {
          return null;
        }
        throw error;
      }
    },
  };
}
