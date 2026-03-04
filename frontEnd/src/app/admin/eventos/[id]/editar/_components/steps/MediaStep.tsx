"use client";

import { Loader2, Check, Upload, Image as ImageIcon, Video } from "lucide-react";
import type { FormData } from "../../page";

interface Props {
    formData: FormData;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    uploadingImage: { card: boolean; kit: boolean; banner: boolean };
    uploadingVideo: boolean;
    videoProgress: number;
    previewLocal: { card: string | null; kit: string | null; banner: string | null };
    setPreviewLocal: React.Dispatch<React.SetStateAction<{ card: string | null; kit: string | null; banner: string | null }>>;
    uploadImagem: (file: File, tipo: "card" | "kit" | "banner") => Promise<void>;
    uploadVideo: (file: File) => Promise<void>;
}

function UploadZone({
    label, hint, aspectLabel, width, height, preview, url, uploading, progress,
    accept, onChange, onClearUrl, previewClass,
}: {
    label: string; hint: string; aspectLabel: string;
    width?: string; height?: string;
    preview: string | null; url: string; uploading: boolean; progress?: number;
    accept: string; onChange: (file: File) => void; onClearUrl?: () => void;
    previewClass?: string;
}) {
    return (
        <div className="space-y-2.5">
            <div>
                <p className="text-xs font-semibold text-slate-700 uppercase tracking-wide">{label}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{hint}</p>
            </div>
            <div className="flex items-start gap-4 flex-wrap">
                {/* Preview box */}
                <div className={`bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl overflow-hidden relative flex items-center justify-center shrink-0 ${previewClass || "w-32 h-32"}`}>
                    {uploading && (
                        <div className="absolute inset-0 bg-white/90 flex flex-col items-center justify-center gap-1.5 z-10">
                            <Loader2 className="w-5 h-5 animate-spin text-[#ed7424]" />
                            {progress !== undefined && <span className="text-[10px] text-slate-500">{progress}%</span>}
                        </div>
                    )}
                    {(preview || url) ? (
                        <img src={preview || url} alt={label} className="w-full h-full object-cover" />
                    ) : (
                        <div className="flex flex-col items-center gap-1.5 p-3 text-center">
                            <ImageIcon className="w-6 h-6 text-slate-300" />
                            <span className="text-[10px] text-slate-400">{aspectLabel}</span>
                        </div>
                    )}
                </div>
                {/* Actions */}
                <div className="flex flex-col gap-2 justify-center">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        {uploading ? "Enviando…" : url ? "Substituir" : "Selecionar"}
                        <input type="file" accept={accept} className="hidden" disabled={uploading}
                            onChange={e => { const f = e.target.files?.[0]; if (f) onChange(f); e.target.value = ""; }}
                        />
                    </label>
                    {url && !uploading && (
                        <span className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-medium">
                            <Check className="w-3 h-3" /> Imagem salva
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}

export function MediaStep({
    formData, setFormData,
    uploadingImage, uploadingVideo, videoProgress,
    previewLocal, setPreviewLocal,
    uploadImagem, uploadVideo,
}: Props) {
    return (
        <div className="space-y-5">
            {/* Imagens */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Imagens do Evento</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Use imagens em alta resolução para melhor apresentação</p>
                </div>
                <div className="p-6 space-y-6 divide-y divide-slate-100">
                    {/* Card */}
                    <UploadZone
                        label="Foto do Card" hint="Formato 1080×1080 px — Exibida nos cards da listagem" aspectLabel="1080×1080"
                        previewClass="w-28 h-28"
                        preview={previewLocal.card} url={formData.cardImagemUrl}
                        uploading={uploadingImage.card}
                        accept="image/jpeg,image/png,image/webp"
                        onChange={f => { setPreviewLocal(prev => ({ ...prev, card: URL.createObjectURL(f) })); uploadImagem(f, "card"); }}
                    />
                    <div className="pt-5">
                        <UploadZone
                            label="Foto do Kit" hint="Formato 600×400 px — Exibida na seção do kit na inscrição" aspectLabel="600×400"
                            previewClass="w-36 h-24"
                            preview={previewLocal.kit} url={formData.kitImagemUrl}
                            uploading={uploadingImage.kit}
                            accept="image/jpeg,image/png,image/webp"
                            onChange={f => { setPreviewLocal(prev => ({ ...prev, kit: URL.createObjectURL(f) })); uploadImagem(f, "kit"); }}
                        />
                    </div>
                    <div className="pt-5">
                        <UploadZone
                            label="Banner do Evento" hint="Formato 1200×420 px — Exibida no topo da página do evento" aspectLabel="1200×420"
                            previewClass="w-52 h-[72px]"
                            preview={previewLocal.banner} url={formData.bannerImagemUrl}
                            uploading={uploadingImage.banner}
                            accept="image/jpeg,image/png,image/webp"
                            onChange={f => { setPreviewLocal(prev => ({ ...prev, banner: URL.createObjectURL(f) })); uploadImagem(f, "banner"); }}
                        />
                    </div>
                </div>
            </div>

            {/* Vídeo */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Vídeo do Percurso</h2>
                    <p className="text-xs text-slate-500 mt-0.5">MP4 · 1920×1080 (16:9) — Exibido na tela de inscrição</p>
                </div>
                <div className="p-6">
                    <div className="flex items-start gap-4 flex-wrap">
                        {/* Preview */}
                        <div className="w-48 aspect-video bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl overflow-hidden relative flex items-center justify-center shrink-0">
                            {uploadingVideo && (
                                <div className="absolute inset-0 bg-white/90 flex flex-col items-center justify-center gap-1.5 z-10">
                                    <Loader2 className="w-5 h-5 animate-spin text-[#ed7424]" />
                                    <span className="text-[10px] text-slate-500">{videoProgress}%</span>
                                </div>
                            )}
                            {formData.percursoVideoUrl ? (
                                <video src={formData.percursoVideoUrl} className="w-full h-full object-cover" muted />
                            ) : (
                                <div className="flex flex-col items-center gap-1.5 text-center p-3">
                                    <Video className="w-6 h-6 text-slate-300" />
                                    <span className="text-[10px] text-slate-400">1920×1080</span>
                                </div>
                            )}
                        </div>
                        {/* Actions */}
                        <div className="flex flex-col gap-2 justify-center">
                            <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors">
                                <Upload className="w-3.5 h-3.5" />
                                {uploadingVideo ? `Enviando… ${videoProgress}%` : formData.percursoVideoUrl ? "Substituir vídeo" : "Selecionar vídeo"}
                                <input type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" disabled={uploadingVideo}
                                    onChange={e => { const f = e.target.files?.[0]; if (f) uploadVideo(f); e.target.value = ""; }}
                                />
                            </label>
                            {formData.percursoVideoUrl && !uploadingVideo && (
                                <span className="flex items-center gap-1.5 text-[11px] text-emerald-600 font-medium">
                                    <Check className="w-3 h-3" /> Vídeo salvo
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
