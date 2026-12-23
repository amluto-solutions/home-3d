import { css } from "lit";

/**
 * A name alone in its element reads in its own direction, whatever stands around it (#770): "מזגן LG" is right inside
 * English texts too. Latin texts do not change, and the text stays on the side where the element's row has it.
 */
export const names = css`
  b,
  h2,
  h3,
  small,
  span {
    unicode-bidi: plaintext;
    text-align: -webkit-match-parent;
    text-align: match-parent;
  }
  button {
    unicode-bidi: plaintext;
  }
`;
