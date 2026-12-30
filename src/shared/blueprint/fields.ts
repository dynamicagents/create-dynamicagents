/**
 * What a blueprint's free text is held to, whatever it creates: the fields its
 * author writes, refused in the same words while the starter's placeholder is
 * still there.
 */
import * as z from "zod";

/**
 * What a starter writes where only its author can say what goes, and what the
 * validator refuses until somebody has.
 */
export const PLACEHOLDER = "TODO:";

/**
 * Text with no line break, counting every line terminator JavaScript knows,
 * which is what makes "one line" a rule rather than a hope. As the pattern a
 * JSON Schema states, so an editor checks it too.
 */
export const ONE_LINE = /^[^\n\r\u2028\u2029]*$/;

/**
 * A string an author writes: read without the space around it, so no reader of
 * it trims again, and refused while it still holds the starter's placeholder.
 */
export const authored = (what: string) =>
  z
    .string()
    .trim()
    .superRefine((value, ctx) => {
      if (value.startsWith(PLACEHOLDER)) {
        ctx.addIssue({
          code: "custom",
          message: `Still the starter's placeholder: write ${what}.`
        });
      } else if (value === "") {
        ctx.addIssue({ code: "custom", message: `Write ${what}.` });
      }
    });

/**
 * The same, held to a rule of its own once somebody has written it: `problem`
 * says why a value will not do, and is not asked about a placeholder.
 */
export const authoredAs = (
  what: string,
  problem: (value: string) => string | undefined
) =>
  authored(what).superRefine((value, ctx) => {
    if (value.startsWith(PLACEHOLDER) || value === "") return;
    const message = problem(value);
    if (message !== undefined) ctx.addIssue({ code: "custom", message });
  });

/** A value of one line, which may not be blank. */
export const oneLine = (what: string) =>
  z.string().superRefine((value, ctx) => {
    if (value.trim() === "") {
      ctx.addIssue({ code: "custom", message: `Write ${what}.` });
    } else if (!ONE_LINE.test(value)) {
      ctx.addIssue({
        code: "custom",
        message: "One line, with no line breaks."
      });
    }
  });
