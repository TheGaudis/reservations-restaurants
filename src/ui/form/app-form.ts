import { createFormHook, revalidateLogic } from "@tanstack/react-form";

import { CheckboxField } from "@/ui/form/CheckboxField";
import { ChipChoiceField } from "@/ui/form/ChipChoiceField";
import { ChoiceField } from "@/ui/form/ChoiceField";
import { DateField } from "@/ui/form/DateField";
import { fieldContext, formContext } from "@/ui/form/form-context";
import { FormAlert } from "@/ui/form/FormAlert";
import { MultiDateField } from "@/ui/form/MultiDateField";
import { NumberField } from "@/ui/form/NumberField";
import { PasswordField } from "@/ui/form/PasswordField";
import { PriceField } from "@/ui/form/PriceField";
import { SegmentedRadio } from "@/ui/form/SegmentedRadio";
import { SubmitButton } from "@/ui/form/SubmitButton";
import { TextAreaField } from "@/ui/form/TextAreaField";
import { TextField } from "@/ui/form/TextField";

/**
 * The forms of the app. A form is made with `useAppForm` and drawn inside `Form`
 * (`ui/form/Form.tsx`):
 *
 *   const form = useAppForm({ defaultValues, validators: { onDynamic: rules }, onSubmit });
 *   <Form form={form}>
 *     <form.AppField name="name">{(f) => <f.TextField label={…} />}</form.AppField>
 *     <form.SubmitButton>{…}</form.SubmitButton>
 *   </Form>
 *
 * Rules: one `onDynamic` validator for the whole form, returning `{ fields: { name: "message" } }`,
 * so a submit shows every error at once, cross-field rules included. The validator runs on every
 * change, blur and submit, but a field shows its message only once it has lost the focus or the
 * form was submitted (`useFieldMessages`): nothing turns red while a first value is being typed,
 * and a message goes away as soon as the value is valid. A submit with errors still runs the
 * validators (`canSubmitWhenInvalid`), so the untouched fields get their message too, and the
 * first invalid field gets the focus (`Form`). `onSubmit` awaits the mutation inside `try/catch` (`handleSubmit`
 * rethrows) and reports a refusal of the backend under its field with `setServerErrors`
 * (`ui/form/errors.ts`), cleared by the next valid change. Until the user changes a field, the form
 * follows new `defaultValues` (data pushed by the backend); after that it keeps what was typed. A
 * form that must start again (another day, another opening) is mounted with a `key`.
 */
const { useAppForm: useBaseAppForm, withFieldGroup } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField,
    TextAreaField,
    DateField,
    MultiDateField,
    PasswordField,
    NumberField,
    PriceField,
    CheckboxField,
    ChoiceField,
    ChipChoiceField,
    SegmentedRadio,
  },
  formComponents: { SubmitButton, FormAlert },
});

// `revalidateLogic` watches one event besides submit: one logic per event, so that both run the validator. After a
// submit, a blur checks nothing: it would clear the refusal of the backend as soon as the focus moves to its field.
const onChange = revalidateLogic({ mode: "change", modeAfterSubmission: "change" });
const onBlur = revalidateLogic({ mode: "blur", modeAfterSubmission: "change" });
const validationLogic: typeof onChange = (props) =>
  props.event.type === "blur" ? onBlur(props) : onChange(props);

/** `useForm` of TanStack Form with the app's fields and validation behaviour (see above). */
export const useAppForm: typeof useBaseAppForm = (options) =>
  useBaseAppForm({ validationLogic, canSubmitWhenInvalid: true, ...options });

/** Group of fields shared by several forms. */
export { withFieldGroup };
