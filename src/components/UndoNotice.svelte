<script lang="ts">
  import { InlineNotification, NotificationActionButton } from "carbon-components-svelte";
  import { onMount } from "svelte";

  export let message: string;
  export let onUndo: () => void;
  export let onClose: () => void;
  export let timeout = 8000;

  // Carbon disables its own timeout on any notification that has an action, so the timer lives here.
  onMount(() => {
    const timer = setTimeout(onClose, timeout);
    return () => clearTimeout(timer);
  });
</script>

<InlineNotification
  lowContrast
  kind="info"
  role="status"
  title={message}
  focusOnOpen={false}
  on:close={onClose}
>
  <svelte:fragment slot="actions">
    <NotificationActionButton id="undo-remove" on:click={onUndo}>Undo</NotificationActionButton>
  </svelte:fragment>
</InlineNotification>
