import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-bold">Não foi possível carregar</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Verifique sua conexão e tente novamente.
      </p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Tentar novamente
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl font-bold">Nada encontrado</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Não encontramos o que você procura.
      </p>
      <Button asChild className="mt-6">
        <Link to="/denuncias">Ver minhas denúncias</Link>
      </Button>
    </div>
  );
}
