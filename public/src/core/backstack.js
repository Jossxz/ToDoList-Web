// Pilha de coisas abertas (menus, folhas, diálogos) que o botão "voltar" do Android fecha.

const stack = [];

/** Registra um "fechar". Devolve a função que tira o registro. */
export function pushBack(close) {
  const entry = { close };
  stack.push(entry);
  return () => {
    const i = stack.indexOf(entry);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** Fecha o que estiver por cima. Devolve false se não havia nada aberto. */
export function handleBack() {
  const entry = stack.pop();
  if (!entry) return false;
  entry.close();
  return true;
}
