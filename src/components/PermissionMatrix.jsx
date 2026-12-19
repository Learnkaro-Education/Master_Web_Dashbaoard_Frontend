import {
  RESOURCES,
  RESOURCE_LABELS,
  UI_ACTIONS,
  changePermission,
} from "../utils/permissions";

// Three sections (Applications, Staff, Departments) x Read / Update / Create / Delete.
// Ticking Update/Create/Delete auto-ticks Read; Read is locked while any of them is ticked.
export default function PermissionMatrix({ value, onChange, disabled = false }) {
  return (
    <div className="space-y-4">
      {RESOURCES.map((resource) => {
        const hasWrite = ["create", "update", "delete"].some(
          (action) => value[`${resource}.${action}`]
        );

        return (
          <div key={resource} className="rounded-lg border border-border-subtle p-4">
            <h4 className="font-semibold text-primary mb-3">
              {RESOURCE_LABELS[resource]}
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {UI_ACTIONS.map((action) => {
                const key = `${resource}.${action}`;
                const locked = action === "read" && hasWrite;

                return (
                  <label
                    key={key}
                    className={`flex items-center gap-2 text-sm capitalize ${
                      disabled || locked ? "text-muted cursor-not-allowed" : "cursor-pointer"
                    }`}
                    title={locked ? "Read is required while Update, Create or Delete is selected" : undefined}
                  >
                    <input
                      type="checkbox"
                      checked={value[key] === true}
                      disabled={disabled || locked}
                      onChange={(event) =>
                        onChange(changePermission(value, resource, action, event.target.checked))
                      }
                    />
                    {action}
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
