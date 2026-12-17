System.import('@udistrital/catalogo-root-config').catch(() => {
  const message = document.getElementById('catalogo-config-error');
  if (message) {
    message.hidden = false;
    message.textContent = 'No fue posible cargar el catálogo. Recarga la página o informa al administrador.';
  }
});
