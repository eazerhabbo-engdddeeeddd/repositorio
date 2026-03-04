"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import {
  User,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Save,
  Loader2,
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  Bell,
  Lock,
  Home,
  Building,
  Camera,
} from "lucide-react";

interface UserData {
  id: string;
  nome: string;
  email: string;
  cpf: string;
  telefone: string | null;
  dataNascimento: string | null;
  sexo: string | null;
  cep: string | null;
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  estado: string | null;
  equipe: string | null;
  pcd: boolean;
  tipoPcd: string | null;
  newsletter: boolean;
  criadoEm: string;
}

interface FormData {
  nome: string;
  telefone: string;
  dataNascimento: string;
  sexo: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
  newsletter: boolean;
}

const estadosBrasileiros = [
  { sigla: "AC", nome: "Acre" },
  { sigla: "AL", nome: "Alagoas" },
  { sigla: "AP", nome: "Amapá" },
  { sigla: "AM", nome: "Amazonas" },
  { sigla: "BA", nome: "Bahia" },
  { sigla: "CE", nome: "Ceará" },
  { sigla: "DF", nome: "Distrito Federal" },
  { sigla: "ES", nome: "Espírito Santo" },
  { sigla: "GO", nome: "Goiás" },
  { sigla: "MA", nome: "Maranhão" },
  { sigla: "MT", nome: "Mato Grosso" },
  { sigla: "MS", nome: "Mato Grosso do Sul" },
  { sigla: "MG", nome: "Minas Gerais" },
  { sigla: "PA", nome: "Pará" },
  { sigla: "PB", nome: "Paraíba" },
  { sigla: "PR", nome: "Paraná" },
  { sigla: "PE", nome: "Pernambuco" },
  { sigla: "PI", nome: "Piauí" },
  { sigla: "RJ", nome: "Rio de Janeiro" },
  { sigla: "RN", nome: "Rio Grande do Norte" },
  { sigla: "RS", nome: "Rio Grande do Sul" },
  { sigla: "RO", nome: "Rondônia" },
  { sigla: "RR", nome: "Roraima" },
  { sigla: "SC", nome: "Santa Catarina" },
  { sigla: "SP", nome: "São Paulo" },
  { sigla: "SE", nome: "Sergipe" },
  { sigla: "TO", nome: "Tocantins" },
];

export default function PerfilPage() {
  const { user: authUser, setUser: setAuthUser } = useAuth();
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Avatar/crop states
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    nome: "",
    telefone: "",
    dataNascimento: "",
    sexo: "",
    cep: "",
    logradouro: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    estado: "",
    newsletter: true,
  });

  // Formatadores
  function formatCPF(cpf: string): string {
    const numbers = cpf.replace(/\D/g, "");
    return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  }

  function formatPhone(phone: string): string {
    const numbers = phone.replace(/\D/g, "");
    if (numbers.length <= 10) {
      return numbers.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
    }
    return numbers.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  }

  function formatCEP(cep: string): string {
    const numbers = cep.replace(/\D/g, "");
    return numbers.replace(/(\d{5})(\d{3})/, "$1-$2");
  }

  function formatDate(dateString: string): string {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  // Carregar dados do usuário
  useEffect(() => {
    async function fetchUser() {
      try {
        const response = await apiFetch("/auth/me");

        if (response.ok) {
          const data = await response.json();
          setUser(data.usuario);

          // Preencher formulário com dados do usuário
          setFormData({
            nome: data.usuario.nome || "",
            telefone: data.usuario.telefone ? formatPhone(data.usuario.telefone) : "",
            dataNascimento: data.usuario.dataNascimento ? data.usuario.dataNascimento.split("T")[0] : "",
            sexo: data.usuario.sexo || "",
            cep: data.usuario.cep ? formatCEP(data.usuario.cep) : "",
            logradouro: data.usuario.logradouro || "",
            numero: data.usuario.numero || "",
            complemento: data.usuario.complemento || "",
            bairro: data.usuario.bairro || "",
            cidade: data.usuario.cidade || "",
            estado: data.usuario.estado || "",
            newsletter: data.usuario.newsletter ?? true,
          });
        }
      } catch (error) {
        console.error("Erro ao carregar perfil:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchUser();
  }, []);

  // Buscar endereço pelo CEP
  async function buscarCEP(cep: string) {
    const cepLimpo = cep.replace(/\D/g, "");
    if (cepLimpo.length !== 8) return;

    setBuscandoCep(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      const data = await response.json();

      if (!data.erro) {
        setFormData((prev) => ({
          ...prev,
          logradouro: data.logradouro || "",
          bairro: data.bairro || "",
          cidade: data.localidade || "",
          estado: data.uf || "",
        }));
      }
    } catch (error) {
      console.error("Erro ao buscar CEP:", error);
    } finally {
      setBuscandoCep(false);
    }
  }

  // Handlers de input
  function handleInputChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    // Limpar mensagem ao editar
    if (message) setMessage(null);
  }

  function handlePhoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    const formatted = formatPhone(e.target.value);
    setFormData((prev) => ({ ...prev, telefone: formatted }));
  }

  function handleCEPChange(e: React.ChangeEvent<HTMLInputElement>) {
    const formatted = formatCEP(e.target.value);
    setFormData((prev) => ({ ...prev, cep: formatted }));

    // Buscar CEP automaticamente quando tiver 9 caracteres (XXXXX-XXX)
    if (formatted.replace(/\D/g, "").length === 8) {
      buscarCEP(formatted);
    }
  }

  // Salvar perfil
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    try {
      const response = await apiFetch("/usuarios/me", {
        method: "PUT",
        body: JSON.stringify({
          nome: formData.nome,
          telefone: formData.telefone.replace(/\D/g, "") || null,
          dataNascimento: formData.dataNascimento || null,
          sexo: formData.sexo || null,
          cep: formData.cep.replace(/\D/g, "") || null,
          logradouro: formData.logradouro || null,
          numero: formData.numero || null,
          complemento: formData.complemento || null,
          bairro: formData.bairro || null,
          cidade: formData.cidade || null,
          estado: formData.estado || null,
          newsletter: formData.newsletter,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setUser(data.usuario);
        setMessage({ type: "success", text: "Perfil atualizado com sucesso!" });

        // Scroll para o topo para ver a mensagem
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        const error = await response.json();
        setMessage({ type: "error", text: error.error || "Erro ao atualizar perfil" });
      }
    } catch (error) {
      console.error("Erro ao salvar perfil:", error);
      setMessage({ type: "error", text: "Erro de conexão. Tente novamente." });
    } finally {
      setSaving(false);
    }
  }

  // Crop: gerar blob 1080x1080 via canvas
  async function getCroppedBlob(imageSrc: string, pixelCrop: Area): Promise<Blob> {
    const image = await new Promise<HTMLImageElement>((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = imageSrc;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(
      image,
      pixelCrop.x, pixelCrop.y, pixelCrop.width, pixelCrop.height,
      0, 0, 1080, 1080
    );
    return new Promise((res) => canvas.toBlob((b) => res(b!), "image/jpeg", 0.92));
  }

  async function handleAvatarSave() {
    if (!cropSrc || !croppedAreaPixels) return;
    setSavingAvatar(true);
    try {
      const blob = await getCroppedBlob(cropSrc, croppedAreaPixels);
      const form = new FormData();
      form.append("avatar", blob, "avatar.jpg");
      const res = await apiFetch("/usuarios/me/avatar", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro ao salvar foto");
      // Atualizar contexto de auth para refletir em toda a app
      if (authUser) setAuthUser({ ...authUser, avatar: data.avatarUrl });
      setCropSrc(null);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSavingAvatar(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="relative w-16 h-16 mx-auto mb-4">
            <div className="absolute inset-0 rounded-full border-4 border-slate-200"></div>
            <div className="absolute inset-0 rounded-full border-4 border-[#ed7424] border-t-transparent animate-spin"></div>
          </div>
          <p className="text-slate-600 font-medium">Carregando perfil...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-600">Não foi possível carregar o perfil.</p>
        <Link href="/atleta" className="text-[#ed7424] hover:underline mt-2 inline-block">
          Voltar ao Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6 md:p-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Meu Perfil
          </h1>
          <p className="text-slate-500 mt-1 text-sm">Gerencie suas informações pessoais</p>
        </div>
        <button
          onClick={handleSubmit}
          disabled={saving}
          className="hidden sm:inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm rounded-xl shadow-md shadow-slate-900/10 transition-all disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424]"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Salvar Alterações
            </>
          )}
        </button>
      </div>

      {/* Mensagem de feedback */}
      {message && (
        <div
          className={`mb-6 p-4 rounded-xl flex items-center gap-3 ${message.type === "success"
            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
            : "bg-red-50 text-red-700 border border-red-200"
            }`}
        >
          {message.type === "success" ? (
            <CheckCircle className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
          )}
          <p className="font-medium">{message.text}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card: Dados Pessoais */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
            <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
              <User className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Dados Pessoais</h2>
              <p className="text-sm text-slate-500">Informações básicas do seu cadastro</p>
            </div>
          </div>

          {/* Foto de perfil */}
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-5">
            <div className="relative group flex-shrink-0">
              {authUser?.avatar ? (
                <img
                  src={authUser.avatar}
                  alt="Foto de perfil"
                  className="w-20 h-20 rounded-xl object-cover ring-1 ring-slate-200"
                />
              ) : (
                <div className="w-20 h-20 bg-[#ed7424] rounded-xl flex items-center justify-center">
                  <span className="text-white font-bold text-2xl">
                    {user.nome.charAt(0).toUpperCase()}
                  </span>
                </div>
              )}
              <label className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 rounded-xl cursor-pointer transition-opacity">
                <Camera className="w-6 h-6 text-white" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setCropSrc(URL.createObjectURL(file));
                    setCrop({ x: 0, y: 0 });
                    setZoom(1);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">Foto de perfil</p>
              <p className="text-sm text-slate-500 mt-0.5">Passe o mouse e clique para alterar</p>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Nome */}
            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">
                Nome Completo
              </label>
              <input
                type="text"
                name="nome"
                value={formData.nome}
                onChange={handleInputChange}
                required
                minLength={3}
                className="w-full px-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                placeholder="Seu nome completo"
              />
            </div>

            {/* Email (readonly) */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">
                <span className="flex items-center gap-2">
                  Email
                  <Lock className="w-4 h-4 text-slate-400" />
                </span>
              </label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="email"
                  value={user.email}
                  readOnly
                  className="w-full pl-11 pr-4 py-3 text-base bg-slate-50 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed shadow-sm"
                />
              </div>
            </div>

            {/* CPF (readonly) */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">
                <span className="flex items-center gap-2">
                  CPF
                  <Lock className="w-4 h-4 text-slate-400" />
                </span>
              </label>
              <input
                type="text"
                value={formatCPF(user.cpf)}
                readOnly
                className="w-full px-4 py-3 text-base bg-slate-50 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed shadow-sm"
              />
            </div>

            {/* Telefone */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">Telefone</label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="tel"
                  name="telefone"
                  value={formData.telefone}
                  onChange={handlePhoneChange}
                  maxLength={15}
                  className="w-full pl-11 pr-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                  placeholder="(00) 00000-0000"
                />
              </div>
            </div>

            {/* Data de Nascimento */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">
                Data de Nascimento
              </label>
              <div className="relative">
                <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="date"
                  name="dataNascimento"
                  value={formData.dataNascimento}
                  onChange={handleInputChange}
                  className="w-full pl-11 pr-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                />
              </div>
            </div>

            {/* Sexo */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">Sexo</label>
              <select
                name="sexo"
                value={formData.sexo}
                onChange={handleInputChange}
                className="w-full px-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all appearance-none cursor-pointer shadow-sm"
              >
                <option value="">Selecione...</option>
                <option value="M">Masculino</option>
                <option value="F">Feminino</option>
              </select>
            </div>
          </div>
        </div>

        {/* Card: Endereço */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
            <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
              <MapPin className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Endereço</h2>
              <p className="text-sm text-slate-500">Usado para retirada de kit e correspondências</p>
            </div>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* CEP */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">CEP</label>
              <div className="relative">
                <input
                  type="text"
                  name="cep"
                  value={formData.cep}
                  onChange={handleCEPChange}
                  maxLength={9}
                  className="w-full px-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                  placeholder="00000-000"
                />
                {buscandoCep && (
                  <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 animate-spin" />
                )}
              </div>
            </div>

            {/* Logradouro */}
            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">Logradouro</label>
              <div className="relative">
                <Home className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  name="logradouro"
                  value={formData.logradouro}
                  onChange={handleInputChange}
                  className="w-full pl-11 pr-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                  placeholder="Rua, Avenida, etc."
                />
              </div>
            </div>

            {/* Número */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">Número</label>
              <input
                type="text"
                name="numero"
                value={formData.numero}
                onChange={handleInputChange}
                className="w-full px-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                placeholder="123"
              />
            </div>

            {/* Complemento */}
            <div className="md:col-span-2">
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">Complemento</label>
              <input
                type="text"
                name="complemento"
                value={formData.complemento}
                onChange={handleInputChange}
                className="w-full px-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                placeholder="Apto, Bloco, etc."
              />
            </div>

            {/* Bairro */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">Bairro</label>
              <input
                type="text"
                name="bairro"
                value={formData.bairro}
                onChange={handleInputChange}
                className="w-full px-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                placeholder="Bairro"
              />
            </div>

            {/* Cidade */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">Cidade</label>
              <div className="relative">
                <Building className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  name="cidade"
                  value={formData.cidade}
                  onChange={handleInputChange}
                  className="w-full pl-11 pr-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all shadow-sm"
                  placeholder="Cidade"
                />
              </div>
            </div>

            {/* Estado */}
            <div>
              <label className="block text-sm font-bold text-slate-700 uppercase tracking-wide mb-2">Estado</label>
              <select
                name="estado"
                value={formData.estado}
                onChange={handleInputChange}
                className="w-full px-4 py-3 text-base bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] transition-all appearance-none cursor-pointer shadow-sm"
              >
                <option value="">Selecione...</option>
                {estadosBrasileiros.map((estado) => (
                  <option key={estado.sigla} value={estado.sigla}>
                    {estado.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Card: Preferências */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
            <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
              <Bell className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Preferências</h2>
              <p className="text-sm text-slate-500">Configure suas notificações</p>
            </div>
          </div>
          <div className="p-6">
            <label className="flex items-center justify-between gap-4 cursor-pointer group">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Mail className="w-5 h-5 text-slate-600" />
                </div>
                <div>
                  <p className="text-base font-bold text-slate-900">Newsletter por email</p>
                  <p className="text-sm text-slate-500 mt-0.5">Fique por dentro dos próximos eventos e promoções</p>
                </div>
              </div>
              {/* Toggle switch */}
              <div className="relative flex-shrink-0">
                <input
                  type="checkbox"
                  name="newsletter"
                  checked={formData.newsletter}
                  onChange={handleInputChange}
                  className="sr-only peer"
                />
                <div className="w-12 h-7 bg-slate-200 peer-checked:bg-[#ed7424] rounded-full transition-colors duration-200" />
                <div className="absolute top-[2px] left-[2px] w-6 h-6 bg-white rounded-full shadow-sm transition-transform duration-200 peer-checked:translate-x-5" />
              </div>
            </label>
          </div>
        </div>

        {/* Card: Informações da Conta */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
            <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
              <Lock className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Informações da Conta</h2>
              <p className="text-sm text-slate-500">Dados do sistema</p>
            </div>
          </div>
          <div className="p-6">
            <div className="flex items-center gap-2 text-base font-medium text-slate-600">
              <Calendar className="w-5 h-5" />
              <span>Conta criada em {formatDate(user.criadoEm)}</span>
            </div>
          </div>
        </div>

        {/* Botão Salvar (mobile) */}
        <div className="sm:hidden">
          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm rounded-xl shadow-md transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Salvando...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Salvar Alterações
              </>
            )}
          </button>
        </div>
      </form>

      {/* Modal de crop de avatar */}
      {cropSrc && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900">Ajustar foto de perfil</h3>
              <p className="text-xs text-slate-500 mt-0.5">Arraste e use o scroll para posicionar</p>
            </div>
            <div className="relative h-72 bg-slate-900">
              <Cropper
                image={cropSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={(_, pixels) => setCroppedAreaPixels(pixels)}
              />
            </div>
            <div className="px-6 py-4 flex justify-end gap-3">
              <button
                onClick={() => setCropSrc(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleAvatarSave}
                disabled={savingAvatar}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white text-sm font-semibold hover:brightness-90 transition-all disabled:opacity-50"
              >
                {savingAvatar ? "Salvando..." : "Salvar foto"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
