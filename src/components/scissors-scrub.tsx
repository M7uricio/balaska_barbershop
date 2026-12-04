"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Quadros 0–120 de public/video/scissors-corner-scrub.mp4 (a primeira metade
 * do vídeo = um giro completo), recortados no quadrado central.
 */
const FRAMES = 121;
const PARALLEL = 6;

const frameUrl = (size: number, i: number) =>
  `/scissors/${size}/${String(i).padStart(3, "0")}.webp`;

/** Carrega primeiro um quadro a cada 8, depois preenche os intervalos. */
function loadOrder() {
  const order = new Set<number>();
  for (const step of [8, 4, 2, 1]) {
    for (let i = 0; i < FRAMES; i += step) order.add(i);
  }
  return [...order];
}

/**
 * Tesoura girando conforme a rolagem. Usa uma sequência de imagens em canvas
 * em vez de buscar posições num <video>: no celular cada busca no vídeo passa
 * pelo decodificador e engasga; desenhar uma imagem já carregada não.
 *
 * O gatilho é a <section> que envolve este componente.
 */
export function ScissorsScrub() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useGSAP(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const size = window.matchMedia("(max-width: 767px)").matches ? 480 : 800;
    canvas.width = size;
    canvas.height = size;

    const frames: (HTMLImageElement | undefined)[] = new Array(FRAMES);
    const state = { frame: 0 };
    let drawn: HTMLImageElement | undefined;
    let cancelled = false;

    // Enquanto o quadro exato não chegou, mostra o carregado mais próximo.
    const render = () => {
      const target = Math.round(state.frame);
      for (let distance = 0; distance < FRAMES; distance++) {
        const image = frames[target - distance] ?? frames[target + distance];
        if (!image) continue;
        if (image !== drawn) {
          context.drawImage(image, 0, 0, size, size);
          drawn = image;
        }
        return;
      }
    };

    const queue = loadOrder();
    const worker = async () => {
      while (!cancelled && queue.length) {
        const i = queue.shift()!;
        const image = new Image();
        image.src = frameUrl(size, i);
        try {
          await image.decode();
        } catch {
          continue;
        }
        if (cancelled) return;
        frames[i] = image;
        render();
      }
    };
    for (let n = 0; n < PARALLEL; n++) void worker();

    // A barra de endereço do celular abre e fecha durante a rolagem; sem
    // isto cada mudança recalcula o gatilho e a tesoura dá um pulo.
    ScrollTrigger.config({ ignoreMobileResize: true });

    gsap.to(state, {
      frame: FRAMES - 1,
      ease: "none",
      onUpdate: render,
      scrollTrigger: {
        // Um ref vindo do pai ainda estaria vazio quando este efeito roda.
        trigger: canvas.closest("section"),
        start: "top top",
        end: "bottom 600px",
        scrub: 0.5,
      },
    });

    return () => {
      cancelled = true;
    };
  });

  return (
    <div
      className="absolute inset-0 bg-cover bg-center"
      // Primeiro quadro como fundo: aparece antes do JavaScript.
      style={{ backgroundImage: `url(${frameUrl(480, 0)})`, mixBlendMode: "screen" }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} width={480} height={480} className="h-full w-full" />
    </div>
  );
}
