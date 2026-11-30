import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import Campo from '../components/Campo';
import { useAuth } from '../context/AuthContext';
import { useFormulario } from '../hooks/useFormulario';

const senhaSchema = z
  .object({
    senhaAtual: z.string().min(1, 'Informe a senha atual'),
    novaSenha: z
      .string()
      .min(8, 'A nova senha deve ter ao menos 8 caracteres')
      .max(72),
    confirmar: z.string(),
  })
  .refine((d) => d.novaSenha === d.confirmar, {
    message: 'As senhas não conferem',
    path: ['confirmar'],
  })
  .refine((d) => d.novaSenha !== d.senhaAtual, {
    message: 'A nova senha deve ser diferente da atual',
    path: ['novaSenha'],
  });

export default function TrocarSenha() {
  const { usuario, trocarSenha, logout } = useAuth();
  const navegar = useNavigate();
  const provisoria = usuario?.deveTrocarSenha ?? false;

  const form = useFormulario(
    { senhaAtual: '', novaSenha: '', confirmar: '' },
    senhaSchema,
    async (dados) => {
      await trocarSenha(dados.senhaAtual, dados.novaSenha);
      navegar('/admin', { replace: true });
    },
  );

  return (
    <div className="caixa-centro caixa-estreita">
      <h1>{provisoria ? 'Defina uma nova senha' : 'Alterar senha'}</h1>
      {provisoria && (
        <p className="alerta alerta-ok" role="status">
          Você entrou com uma senha provisória. Escolha uma senha só sua para
          continuar.
        </p>
      )}
      <form className="formulario" onSubmit={form.enviar} noValidate>
        <Campo
          id="s-atual"
          rotulo={provisoria ? 'Senha provisória' : 'Senha atual'}
          erro={form.erros.senhaAtual}
        >
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="current-password"
              value={form.valores.senhaAtual}
              onChange={(e) => form.definir('senhaAtual', e.target.value)}
            />
          )}
        </Campo>
        <Campo
          id="s-nova"
          rotulo="Nova senha"
          dica="Mínimo de 8 caracteres."
          erro={form.erros.novaSenha}
        >
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="new-password"
              value={form.valores.novaSenha}
              onChange={(e) => form.definir('novaSenha', e.target.value)}
            />
          )}
        </Campo>
        <Campo
          id="s-confirmar"
          rotulo="Repita a nova senha"
          erro={form.erros.confirmar}
        >
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="new-password"
              value={form.valores.confirmar}
              onChange={(e) => form.definir('confirmar', e.target.value)}
            />
          )}
        </Campo>
        {form.erroGeral && (
          <p className="alerta alerta-erro" role="alert">
            {form.erroGeral}
          </p>
        )}
        <div className="linha">
          <button className="btn" type="submit" disabled={form.enviando}>
            {form.enviando ? 'Salvando…' : 'Salvar nova senha'}
          </button>
          {provisoria ? (
            <button
              className="btn btn-secundario"
              type="button"
              onClick={logout}
            >
              Sair
            </button>
          ) : (
            <button
              className="btn btn-secundario"
              type="button"
              onClick={() => navegar(-1)}
            >
              Cancelar
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
