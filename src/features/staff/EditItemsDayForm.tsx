import { FormattedMessage, useIntl } from "react-intl";

import { cutoffParts } from "@/domain/cutoff";
import type { IsoDate } from "@/domain/paris";
import { accentOf } from "@/features/restaurants/accent";
import { CutoffFields, DayTextFields } from "@/features/staff/DayFields";
import {
  editRefusalMessage,
  openDayRefusalField,
  type OpenDayRefusal,
} from "@/features/staff/open-day-errors";
import {
  itemsDayInput,
  itemsDayProblems,
  type DayFieldValues,
  type ItemsDayInput,
} from "@/features/staff/open-day-rules";
import type { ItemsStaffService } from "@/features/staff/staff-service-query";
import { useAppForm } from "@/ui/form/app-form";
import { setFormError, setServerErrors } from "@/ui/form/errors";
import { Form } from "@/ui/form/Form";

import styles from "@/features/staff/OpenMenuForm.module.css";

const DAY_TEXT_FIELDS = { theme: "theme", note: "note" } as const;
const CUTOFF_FIELDS = { cutoffDate: "cutoffDate", cutoffTime: "cutoffTime" } as const;

interface EditItemsDayFormProps {
  service: ItemsStaffService;
  /** Today in Paris. */
  today: IsoDate;
  /** The instant the page was loaded at: a cutoff before it is already past. */
  now: number;
  /** Saves the change; resolves to the refusal, or to `null` once saved. */
  onSubmit: (change: ItemsDayInput) => Promise<OpenDayRefusal | null>;
}

/** Changes the texts and the cutoff of a takeaway day. Its day stays; its items change on their own pages. */
export function EditItemsDayForm({ service, today, now, onSubmit }: EditItemsDayFormProps) {
  const intl = useIntl();
  const cutoff = cutoffParts(service.closesAt);
  const defaultValues: DayFieldValues = {
    theme: service.theme,
    note: service.note,
    cutoffDate: cutoff.day,
    cutoffTime: cutoff.time,
  };
  const form = useAppForm({
    defaultValues,
    validators: {
      onDynamic: ({ value }) => {
        const fields = itemsDayProblems(intl, value, service.date);
        return fields === undefined ? undefined : { fields };
      },
    },
    onSubmit: async ({ value, formApi }) => {
      const change = itemsDayInput(value);
      if (change === null) return;
      const refusal = await onSubmit(change);
      if (refusal === null) return;
      const field = openDayRefusalField(refusal);
      const message = editRefusalMessage(intl, refusal);
      if (
        field === "theme" ||
        field === "note" ||
        field === "cutoffDate" ||
        field === "cutoffTime"
      ) {
        setServerErrors(formApi, { [field]: message });
      } else {
        setFormError(formApi, message);
      }
    },
  });
  return (
    <Form form={form} className={styles["form"]}>
      <DayTextFields form={form} fields={DAY_TEXT_FIELDS} />
      <CutoffFields
        form={form}
        fields={CUTOFF_FIELDS}
        today={today}
        now={now}
        accent={accentOf(service.restaurant)}
      />
      <form.FormAlert />
      <form.SubmitButton
        pendingLabel={
          <FormattedMessage
            id="staff.edit.pending"
            defaultMessage="Enregistrement…"
            description="modifier un service : bouton pendant l'envoi"
          />
        }
      >
        <FormattedMessage
          id="staff.edit.submit"
          defaultMessage="Enregistrer"
          description="modifier un service : bouton d'envoi"
        />
      </form.SubmitButton>
    </Form>
  );
}
