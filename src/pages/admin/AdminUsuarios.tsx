import { useState } from 'react';
import { z } from 'zod';
import { api, mensagemDeErro } from '../../api/client';
import type { Perfil, Usuario } from '../../api/types';
import Campo from '../../components/Campo';
import Estado from '../../components/Estado';
import { useAuth } from '../../context/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { useFormulario } from '../../hooks/useFormulario';

const novoSchema = z.object({
  nome: z.string().trim().min(2, 'Informe o nome').max(100),
  email: z.string().trim().toLowerCase().email('E-mail inválido'),
  senha: z
    .string()
    .min(8, 'A senha provisória deve ter ao menos 8 caracteres')
    .max(72),
  perfil: z.enum(['ADMIN', 'OPERADOR']),
});

export default function AdminUsuarios() {
  const { usuario: eu } = useAuth();
  const { dados, carregando, erro, recarregar } = useFetch(
    (s) => api<Usuario[]>('/usuarios', { auth: true, signal: s }),
    [],
  );
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [redefinindo, setRedefinindo] = useState<number | null>(null);
  const [novaSenha, setNovaSenha] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);

  const form = useFormulario(
    { nome: '', email: '', senha: '', perfil: 'OPERADOR' as Perfil },
    novoSchema,
    async (d, redefinir) => {
      await api('/usuarios', { method: 'POST', auth: true, body: d });
      setAviso(
        `Usuário ${d.nome} criado. Entregue a senha provisória a ele: será pedida a troca no primeiro acesso.`,
      );
      redefinir();
      recarregar();
    },
  );

  async function executar(acao: () => Promise<unknown>, sucesso?: string) {
    setErroAcao(null);
    setAviso(null);
    try {
      await acao();
      if (sucesso) setAviso(sucesso);
      recarregar();
    } catch (e) {
      setErroAcao(mensagemDeErro(e));
    }
  }

  function confirmarRedefinicao(u: Usuario) {
    if (novaSenha.length < 8) {
      setErroAcao('A senha provisória deve ter ao menos 8 caracteres.');
      return;
    }
    void executar(async () => {
      await api(`/usuarios/${u.id}/redefinir-senha`, {
        method: 'POST',
        auth: true,
        body: { novaSenha },
      });
      setRedefinindo(null);
      setNovaSenha('');
    }, `Senha de ${u.nome} redefinida. Ela precisará trocá-la no próximo acesso.`);
  }

  return (
    <>
      <h2>Novo usuário</h2>
      <form className="formulario painel" onSubmit={form.enviar} noValidate>
        <Campo id="u-nome" rotulo="Nome" erro={form.erros.nome}>
          {(p) => (
            <input
              {...p}
              value={form.valores.nome}
              onChange={(e) => form.definir('nome', e.target.value)}
            />
          )}
        </Campo>
        <Campo
          id="u-email"
          rotulo="E-mail (usado para entrar)"
          erro={form.erros.email}
        >
          {(p) => (
            <input
              {...p}
              type="email"
              value={form.valores.email}
              onChange={(e) => form.definir('email', e.target.value)}
            />
          )}
        </Campo>
        <div className="duas-colunas">
          <Campo
            id="u-senha"
            rotulo="Senha provisória"
            dica="Ele troca no primeiro acesso."
            erro={form.erros.senha}
          >
            {(p) => (
              <input
                {...p}
                type="text"
                autoComplete="off"
                value={form.valores.senha}
                onChange={(e) => form.definir('senha', e.target.value)}
              />
            )}
          </Campo>
          <Campo id="u-perfil" rotulo="Perfil" erro={form.erros.perfil}>
            {(p) => (
              <select
                {...p}
                value={form.valores.perfil}
                onChange={(e) =>
                  form.definir('perfil', e.target.value as Perfil)
                }
              >
                <option value="OPERADOR">
                  Operador (pedidos, produtos e mensagens)
                </option>
                <option value="ADMIN">
                  Administrador (tudo, inclusive relatórios e usuários)
                </option>
              </select>
            )}
          </Campo>
        </div>
        {form.erroGeral && (
          <p className="alerta alerta-erro" role="alert">
            {form.erroGeral}
          </p>
        )}
        <div>
          <button className="btn" type="submit" disabled={form.enviando}>
            {form.enviando ? 'Criando…' : 'Criar usuário'}
          </button>
        </div>
      </form>

      <h2>Usuários</h2>
      {aviso && (
        <p className="alerta alerta-ok" role="status">
          {aviso}
        </p>
      )}
      {erroAcao && (
        <p className="alerta alerta-erro" role="alert">
          {erroAcao}
        </p>
      )}
      <Estado
        carregando={carregando && !dados}
        erro={erro}
        onTentarNovamente={recarregar}
      >
        <div className="tabela-rolavel">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Perfil</th>
                <th>Senha</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {dados?.map((u) => {
                const ehEu = u.id === eu?.id;
                return (
                  <tr key={u.id}>
                    <td>
                      {u.nome}
                      {ehEu && ' (você)'}
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        aria-label={`Perfil de ${u.nome}`}
                        value={u.perfil}
                        disabled={ehEu}
                        onChange={(e) =>
                          executar(() =>
                            api(`/usuarios/${u.id}`, {
                              method: 'PATCH',
                              auth: true,
                              body: { perfil: e.target.value },
                            }),
                          )
                        }
                      >
                        <option value="OPERADOR">Operador</option>
                        <option value="ADMIN">Administrador</option>
                      </select>
                    </td>
                    <td>
                      {u.deveTrocarSenha
                        ? 'Provisória'
                        : 'Definida pelo usuário'}
                    </td>
                    <td className="acoes">
                      {redefinindo === u.id ? (
                        <span className="linha">
                          <input
                            aria-label={`Nova senha provisória de ${u.nome}`}
                            placeholder="Nova senha provisória"
                            value={novaSenha}
                            onChange={(e) => setNovaSenha(e.target.value)}
                          />
                          <button
                            className="btn"
                            onClick={() => confirmarRedefinicao(u)}
                          >
                            Confirmar
                          </button>
                          <button
                            className="btn btn-secundario"
                            onClick={() => {
                              setRedefinindo(null);
                              setNovaSenha('');
                            }}
                          >
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <>
                          <button
                            className="btn btn-link"
                            onClick={() => {
                              setRedefinindo(u.id);
                              setNovaSenha('');
                              setErroAcao(null);
                            }}
                          >
                            Redefinir senha
                          </button>
                          <button
                            className="btn btn-link"
                            disabled={ehEu}
                            onClick={() => {
                              if (
                                confirm(
                                  `Remover o usuário ${u.nome}? Essa ação não pode ser desfeita.`,
                                )
                              ) {
                                void executar(
                                  () =>
                                    api(`/usuarios/${u.id}`, {
                                      method: 'DELETE',
                                      auth: true,
                                    }),
                                  `Usuário ${u.nome} removido.`,
                                );
                              }
                            }}
                          >
                            Remover
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Estado>
    </>
  );
}
