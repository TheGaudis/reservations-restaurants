import { Toast } from "@base-ui/react/toast";
import type { RefObject } from "react";
import { defineMessage, useIntl } from "react-intl";

import { toastManager } from "@/ui/feedback/toast";
import { CheckIcon, PriorityHighIcon } from "@/ui/icons";

import styles from "@/ui/feedback/Toaster.module.css";

/** Display time of a toast, in milliseconds. */
const TOAST_DURATION_MS = 3500;

const viewportMessage = defineMessage({
  id: "ui.toast.viewport",
  defaultMessage: "Notifications",
  description: "nom de la zone des notifications",
});

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => (
    // Nothing to act on in a toast: out of the tab order. Base UI hides an error toast from
    // assistive technologies (an alert announces it), and a focusable hidden element breaks axe's
    // aria-hidden-focus.
    <Toast.Root key={toast.id} toast={toast} tabIndex={-1} className={styles["toast"]}>
      <span className={styles["mark"]} aria-hidden="true">
        {toast.type === "error" ? <PriorityHighIcon /> : <CheckIcon />}
      </span>
      <Toast.Title className={styles["title"]} render={<p />} />
    </Toast.Root>
  ));
}

interface ToasterProps {
  /** Element that receives the notification area; `<body>` by default. */
  container?: RefObject<HTMLElement | null> | undefined;
}

/**
 * Notification area of the page, mounted once at the root: shows what `showToast` adds, one toast
 * at a time, for 3.5 s. The F6 key of Base UI reaches it from the keyboard.
 */
export function Toaster({ container }: ToasterProps) {
  const intl = useIntl();
  return (
    <Toast.Provider toastManager={toastManager} limit={1} timeout={TOAST_DURATION_MS}>
      <Toast.Portal container={container}>
        <Toast.Viewport
          className={styles["viewport"]}
          aria-label={intl.formatMessage(viewportMessage)}
        >
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}
