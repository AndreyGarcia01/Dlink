import { useState, useEffect } from "react";
import { api } from "../services/api";

interface PerfilEmpresaProps {
  onUpdateName?: (name: string) => void;
}

function PerfilEmpresa({ onUpdateName }: PerfilEmpresaProps) {
  const [razaoSocial, setRazaoSocial] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [setor, setSetor] = useState("");
  const [descricao, setDescricao] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function carregarPerfil() {
      try {
        const response = await api.get("/profile/me");
        const data = response.data;

        setRazaoSocial(data.name || "");
        setCnpj(data.cnpj || "");
        setSetor(data.sector || "");
        setDescricao(data.companyDescription || "");
      } catch (error) {
        console.error("Erro ao carregar perfil da empresa", error);
      } finally {
        setIsLoading(false);
      }
    }
    void carregarPerfil();
  }, []);

  const salvarAlteracoes = async () => {
    setIsSaving(true);
    try {
      await api.put("/profile/me", {
        name: razaoSocial,
        cnpj: cnpj,
        sector: setor,
        companyDescription: descricao,
      });
      onUpdateName?.(razaoSocial);
      alert("Perfil da empresa salvo com sucesso!");
    } catch {
      alert("Erro ao salvar o perfil da empresa.");
    } finally {
      setIsSaving(false);
    }
  };

  const initial = razaoSocial.charAt(0).toUpperCase() || "E";

  if (isLoading) {
    return (
      <div style={{ padding: "20px", textAlign: "center" }}>
        Carregando perfil...
      </div>
    );
  }

  return (
    <div className="perfil-page">
      <h1>Perfil da Empresa</h1>
      <p className="dashboard-subtitle">
        Informações visíveis para os candidatos
      </p>

      <div className="perfil-card">
        <h3>Informações da empresa</h3>

        <div className="perfil-basic-row">
          <div className="perfil-avatar">{initial}</div>
          <div className="field perfil-name-field">
            <label htmlFor="empresa-razao">Razão social *</label>
            <input
              id="empresa-razao"
              type="text"
              value={razaoSocial}
              onChange={(e) => setRazaoSocial(e.target.value)}
              placeholder="Nome da empresa"
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="empresa-cnpj">CNPJ</label>
            <input
              id="empresa-cnpj"
              type="text"
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              placeholder="00.000.000/0001-00"
            />
          </div>
          <div className="field">
            <label htmlFor="empresa-setor">Setor de atuação</label>
            <input
              id="empresa-setor"
              type="text"
              value={setor}
              onChange={(e) => setSetor(e.target.value)}
              placeholder="Ex: Tecnologia, Varejo..."
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="empresa-descricao">Descrição da empresa</label>
          <textarea
            id="empresa-descricao"
            className="perfil-textarea"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Conte um pouco sobre a empresa, cultura e ações de inclusão..."
          />
        </div>
      </div>

      <button
        type="button"
        className="save-btn"
        onClick={salvarAlteracoes}
        disabled={isSaving}
      >
        {isSaving ? "Salvando..." : "Salvar alterações"}
      </button>
    </div>
  );
}

export default PerfilEmpresa;
