<script lang="ts">
  import { InlineNotification, NotificationActionButton } from "carbon-components-svelte";

  export let message: string;
  export let onUndo: () => void;
  export let onClose: () => void;
  export let timeout = 8000;
</script>

<InlineNotification
  lowContrast
  kind="info"
  role="status"
  title={message}
  {timeout}
  on:close={onClose}
>
  <svelte:fragment slot="actions">
    <NotificationActionButton on:click={onUndo}>Undo</NotificationActionButton>
  </svelte:fragment>
</InlineNotification>
