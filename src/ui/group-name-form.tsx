import { useRef, useState } from "preact/hooks";
import { groupNameProblem } from "../library";
import { useYouSubs } from "../state";
import { focusFirst } from "./focus";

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

  const saving = useRef(false);

  const save = async (event: Event) => {
    event.preventDefault();
    if (saving.current) return;
    const found = groupNameProblem(library, name, renamingId);
    setProblem(found);
    if (found) return;
    saving.current = true;
    const saved = await onSave(name);
    saving.current = false;
    if (saved) onDone();
  };

  return (
    <form class="name-form" onSubmit={save}>
      <input
        ref={focusFirst}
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
