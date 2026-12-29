import { beforeEach } from "vitest";
import {
  clearJwksCache,
  useStorageReset
} from "@dynamicagents/gates-core/testing";

// Every spec starts from an empty gate: no stored state, and no key cached from
// the case before it.
useStorageReset();
beforeEach(() => clearJwksCache());
