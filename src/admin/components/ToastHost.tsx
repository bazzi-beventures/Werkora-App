import type { ToastState } from './useToast'

// Rendert den Toast von useToast — ans Ende des Screens setzen.
export function ToastHost({ toast }: { toast: ToastState | null }) {
  if (!toast) return null
  return (
    <div className="admin-toast-container">
      <div className={`admin-toast ${toast.kind}`}>{toast.msg}</div>
    </div>
  )
}
