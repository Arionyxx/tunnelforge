import * as Toast from "@radix-ui/react-toast";
import { useAppStore } from "../../state/use-app-store";
import { cn } from "../../lib/cn";

export function ToastHost() {
  const toasts = useAppStore((state) => state.toasts);
  const dismissToast = useAppStore((state) => state.dismissToast);

  return (
    <Toast.Provider swipeDirection="right">
      {toasts.map((toast) => (
        <Toast.Root
          key={toast.id}
          open
          onOpenChange={(open) => {
            if (!open) dismissToast(toast.id);
          }}
          className={cn(
            "glass-panel animate-fade-up mb-3 w-[360px] rounded-3xl p-4",
            toast.variant === "error" && "border border-forge-rose/30",
            toast.variant === "success" && "border border-forge-accent/30",
          )}
        >
          <Toast.Title className="text-sm font-semibold text-white">{toast.title}</Toast.Title>
          {toast.description ? (
            <Toast.Description className="mt-1 text-sm text-forge-300">
              {toast.description}
            </Toast.Description>
          ) : null}
        </Toast.Root>
      ))}
      <Toast.Viewport className="fixed bottom-6 right-6 z-50 outline-none" />
    </Toast.Provider>
  );
}

