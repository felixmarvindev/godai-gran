/** Parse Africa's Talking cumulative `text` field into the latest user input. */
export function parseUssdInput(
  inboundText: string,
  previousInboundText?: string
): { input: string; segments: string[] } {
  const segments = inboundText === "" ? [] : inboundText.split("*");
  const previousSegments =
    previousInboundText === undefined || previousInboundText === ""
      ? []
      : previousInboundText.split("*");

  if (segments.length <= previousSegments.length) {
    return { input: "", segments };
  }

  return {
    input: segments[segments.length - 1] ?? "",
    segments,
  };
}
