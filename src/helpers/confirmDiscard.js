// Hours open in the side panel with changes not saved, and another click
// would replace or close them (issues/492): ask before losing the changes.
// Resolves true to go on (changes dropped), false to keep editing.
export function confirmDiscard (buefy) {
  return new Promise(resolve => {
    buefy.dialog.confirm({
      title: 'Canvis sense desar',
      message: 'Les hores obertes tenen canvis sense desar. Els descartes?',
      confirmText: 'Descarta els canvis',
      cancelText: 'Continua editant',
      type: 'is-warning',
      onConfirm: () => resolve(true),
      onCancel: () => resolve(false)
    })
  })
}
