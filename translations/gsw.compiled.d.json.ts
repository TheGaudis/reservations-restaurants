import type { MessageFormatElement } from "react-intl";

import type french from "./fr.json";

// react-intl types a catalogue as holding every message. This one may lack some, which then show in French
// (`onError` of src/intl/intl.ts): declared whole so that a new French message does not fail `tsc`.
declare const messages: Record<keyof typeof french, MessageFormatElement[]>;
export default messages;
