"use client";

import { useState } from "react";
import { BrasilIntroVideo } from "./brasil-intro-video";

export function BrasilIdentPreview() {
  const [playing, setPlaying] = useState(true);
  const [error, setError] = useState(false);
  return <main className="bb-loader-preview">
    <h1>BRASIL BURGUER</h1>
    <BrasilIntroVideo playing={playing} loop onError={() => setError(true)}/>
    {error ? <p className="bb-loader-preview-error" role="status">Não foi possível abrir a animação. Atualize a página.</p> : null}
    <div className="bb-loader-preview-actions">
      <button type="button" onClick={() => setPlaying(value => !value)}>{playing ? "Pausar animação" : "Reproduzir animação"}</button>
      <a href="/">Ver entrada no site ↗</a>
    </div>
  </main>;
}
