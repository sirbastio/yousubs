import { type ChannelRef, setMembership } from "./library";
import { changeLibrary, currentLibrary, currentState, rememberAvatars, showMessage } from "./state";

export async function removeFromGroup({ id, name }: ChannelRef, groupId: string): Promise<void> {
  const group = currentLibrary().groups.find((group) => group.id === groupId);
  const avatar = currentState().avatars[id] ?? null;
  const setMember = (member: boolean) =>
    changeLibrary((library) =>
      library.groups.some((group) => group.id === groupId) ? setMembership(library, { id, name }, groupId, member) : library,
    );
  if (!group || !(await setMember(false))) return;
  showMessage(`Removed ${name} from ${group.name}`, {
    undo: async () => {
      if (await setMember(true)) await rememberAvatars([{ id, name, avatar }]);
    },
  });
}
