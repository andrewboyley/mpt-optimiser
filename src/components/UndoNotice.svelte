<script lang="ts">
  import { InlineNotification, NotificationActionButton } from "carbon-components-svelte";
  import { onMount } from "svelte";

  export let message: string;
  export let onUndo: () => void;
  /** `hadFocus` is true when focus was inside the notice as it closed. */
  export let onClose: (hadFocus: boolean) => void;
  export let timeout = 15000;

  let root: HTMLElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let paused = false;
  const start = () => {
    clearTimeout(timer);
    if (!paused)
      timer = setTimeout(() => onClose(root?.contains(document.activeElement) ?? false), timeout);
  };
  const pause = (value: boolean) => {
    paused = value;
    if (value) clearTimeout(timer);
    else start();
  };

  // Carbon disables its own timeout on any notification that has an action, so the timer lives here.
  // It waits while the pointer or focus is inside, so a slow reader or keyboard user is not cut off.
  onMount(() => {
    start();
    return () => clearTimeout(timer);
  });
</script>

<div
  bind:this={root}
  role="presentation"
  onmouseenter={() => pause(true)}
  onmouseleave={() => pause(root.contains(document.activeElement))}
  onfocusin={() => pause(true)}
  onfocusout={(event) => pause(root.contains(event.relatedTarget as Node | null))}
>
  <InlineNotification
    lowContrast
    kind="info"
    role="status"
    title={message}
    focusOnOpen={false}
    on:close={() => onClose(root.contains(document.activeElement))}
  >
    <svelte:fragment slot="actions">
      <NotificationActionButton id="undo-remove" on:click={onUndo}>Undo</NotificationActionButton>
    </svelte:fragment>
  </InlineNotification>
</div>
