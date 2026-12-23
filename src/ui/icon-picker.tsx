import { useState } from "preact/hooks";
import { focusFirst } from "./focus";
import { GroupIcon, findIcons, isFolder } from "./group-icon";

interface Props {
  current: string | undefined;
  onChoose: (icon: string | undefined) => void;
}

export function IconPicker({ current, onChoose }: Props) {
  const [wanted, setWanted] = useState("");
  const found = findIcons(wanted);
  const chosen = isFolder(current) ? undefined : current;
  return (
    <form
      class="icon-picker"
      onSubmit={(event) => {
        event.preventDefault();
        if (wanted.trim() && found[0]) onChoose(found[0].icon);
      }}
    >
      <input
        ref={focusFirst}
        class="text-field"
        aria-label="Search icons"
        placeholder="Search icons"
        value={wanted}
        onInput={(event) => setWanted(event.currentTarget.value)}
      />
      {found.length === 0 && (
        <p class="quiet" role="status">
          No icons match “{wanted.trim()}”.
        </p>
      )}
      <div class="icon-choices" role="group" aria-label="Icons">
        {found.map(({ icon, label }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            aria-pressed={icon === chosen}
            title={label}
            onClick={() => onChoose(icon)}
          >
            <GroupIcon icon={icon} />
          </button>
        ))}
      </div>
    </form>
  );
}
