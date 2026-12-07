/**
 * JSON that is safe inside an HTML <script> tag. "<" becomes the JSON escape <, so text
 * such as "</script>" can't close the tag, and it still parses to the same data.
 */
export const scriptJson = (data: unknown) => JSON.stringify(data).replaceAll('<', '\\u003c');
