import { useState } from "preact/hooks";
import { groupNameProblem } from "../library";
import { useYouSubs } from "../state";

interface Props {
  action: string;
  initial?: string;
  renamingId?: string;
  onSave: (name: string) => Promise<boolean>;
  onDone: () => void;
}

export function GroupNameForm({ action, initial = "", renamingId, onSave, onDone }: Props) {
  const { library } = useYouSubs();
  const [name, setName] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);

  const save = async (event: Event) => {
    event.preventDefault();
    const found = groupNameProblem(library, name, renamingId);
    setProblem(found);
    if (!found && (await onSave(name))) onDone();
  };

  return (
    <form class="name-form" onSubmit={save}>
      <input
        ref={(input) => {
          if (input && !input.dataset.focused) {
            input.dataset.focused = "yes";
            input.focus();
          }
        }}
        aria-label="Group name"
        aria-invalid={problem !== null}
        placeholder="Group name"
        value={name}
        onInput={(event) => {
          setName(event.currentTarget.value);
          setProblem(null);
        }}
      />
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
      <div class="form-actions">
        <button type="button" class="text-button" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" class="text-button strong">
          {action}
        </button>
      </div>
    </form>
  );
}
