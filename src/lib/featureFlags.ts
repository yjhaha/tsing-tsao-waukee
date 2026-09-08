// Temporary kill switch for delivery ordering. Flip back to true to restore it.
//
// Explicitly typed as `boolean` (not the inferred literal `false`) so TypeScript
// does not narrow the disabled branches away as dead code — that keeps both
// states compiling and lint-clean, so flipping this back is a one-word change.
export const DELIVERY_ENABLED: boolean = false
