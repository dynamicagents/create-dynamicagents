/**
 * The adapters the CLI offers, as its second question, once the kind is a gate.
 * Data, so `--help` and the menu read one list.
 */
import type { Adapter } from "@/gate/spec";

export interface AdapterOffer {
  value: Adapter;
  label: string;
  /** One line in the menu. */
  hint: string;
}

export const ADAPTER_OFFERS: readonly AdapterOffer[] = [
  {
    value: "slack",
    label: "Slack",
    hint: "an app in one Slack workspace, in channels and direct messages"
  }
];
