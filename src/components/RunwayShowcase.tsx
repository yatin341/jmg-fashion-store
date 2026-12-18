"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  Pause,
  Play,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { Product, RunwayLookConfig } from "@/lib/types";
import { RUNWAY_LOOKS } from "@/lib/seed-data";
import { useStore } from "@/context/StoreContext";

interface RunwayShowcaseProps {
  products: Product[];
  initialLooks?: RunwayLookConfig[];
}

interface BodyState {
  a: number;
  lookIdx: number;
  x: number;
  g: number;
  vel: number;
  from: number;
  lastGoal: number;
  onTrip: boolean;
}

const N_BODIES = 12;
const N_LOOKS = 6;
const K_SPRING = 95;
const C_DAMP = 2 * Math.sqrt(K_SPRING);

export function RunwayShowcase({
  products,
  initialLooks,
}: RunwayShowcaseProps) {
  const { addToCart, toggleWishlist, isWishlisted, showToast } = useStore();
  const baseLooks =
    initialLooks && initialLooks.length > 0 ? initialLooks : RUNWAY_LOOKS;

  const productMap = useMemo(() => {
    const m = new Map<string, Product>();
    for (const p of products) m.set(p.id, p);
    return m;
  }, [products]);

  // Customer can also swap any slot in a look with another item from JMG Shop
  const [customSwaps, setCustomSwaps] = useState<Record<string, string>>({});
  const [swapOpenFor, setSwapOpenFor] = useState<string | null>(null);

  const resolvedLooks = useMemo(() => {
    return baseLooks.map((look, lookIdx) => {
      const resolvedPieces = look.pieces
        .map((piece, idx) => {
          const swapKey = `${lookIdx}-${idx}`;
          const targetId = customSwaps[swapKey] || piece.productId;
          const prod =
            productMap.get(targetId) ||
            productMap.get(piece.productId) ||
            products[idx % Math.max(1, products.length)];
          if (!prod) return null;
          return { ...piece, product: prod, num: idx + 1, slotIdx: idx };
        })
        .filter(Boolean) as (RunwayLookConfig["pieces"][number] & {
        product: Product;
        num: number;
        slotIdx: number;
      })[];
      const bundleMrp = resolvedPieces.reduce((s, p) => s + p.product.price, 0);
      const bundleSale = Math.round(bundleMrp * 0.9);
      return { ...look, resolvedPieces, bundleMrp, bundleSale };
    });
  }, [baseLooks, productMap, products, customSwaps]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [lookPanelOpen, setLookPanelOpen] = useState(false);
  const [still, setStill] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [engaged, setEngaged] = useState(false);
  const [panelHover, setPanelHover] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [hotNum, setHotNum] = useState<number | null>(null);
  const [openPickers, setOpenPickers] = useState<Record<string, boolean>>({});
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const [addedCards, setAddedCards] = useState<Record<string, boolean>>({});
  const [bundleMsg, setBundleMsg] = useState<string>("");
  const [mode, setMode] = useState<"ring" | "classic">("ring");
  const [stageDims, setStageDims] = useState({ w: 900, h: 580, modelH: 480 });
  const [cursorState, setCursorState] = useState<{
    on: boolean;
    view: boolean;
    link: boolean;
    dragging: boolean;
    x: number;
    y: number;
  }>({ on: false, view: false, link: false, dragging: false, x: 0, y: 0 });

  const stageRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const bodyElsRef = useRef<(HTMLDivElement | null)[]>([]);
  const targetRef = useRef(0);
  const curRef = useRef(-0.9);
  const velRef = useRef(0);
  const draggingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef(0);
  const stillRef = useRef(false);
  const modeRef = useRef<"ring" | "classic">("ring");
  const dimsRef = useRef({ w: 900, h: 580, modelH: 480, unit: 300, fs: 1.08 });
  const bodiesRef = useRef<BodyState[]>(
    Array.from({ length: N_BODIES }, (_, a) => ({
      a,
      lookIdx: a % N_LOOKS,
      x: a,
      g: a,
      vel: 0,
      from: a,
      lastGoal: a,
      onTrip: false,
    }))
  );

  const measure = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const isDesktop = window.innerWidth >= 750;
    const nextMode = isDesktop ? "ring" : "classic";
    modeRef.current = nextMode;
    setMode(nextMode);

    const rect = stage.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || 520;
    const fs = nextMode === "ring" ? 1.08 : 1;
    const modelH =
      nextMode === "ring"
        ? Math.max(220, Math.round((h - 30 - 16) / 1.08))
        : Math.max(220, Math.round(h - 24 - 16));
    const unit =
      nextMode === "ring" ? Math.max(120, 0.3 * w) : Math.max(90, w * 0.32 * 1.6);

    dimsRef.current = { w, h, modelH, unit, fs };
    setStageDims({ w, h, modelH });
  }, []);

  const renderBodies = useCallback((isStillNow: boolean) => {
    const { w: W, h: H, modelH, fs } = dimsRef.current;
    if (!W || !H) return;
    const bodyWidth = modelH * 0.5625;

    if (modeRef.current === "ring") {
      const cx = 0.5 * W;
      const R = 0.62 * W;
      const P = 1.65 * W;
      const floor = H - 30;
      const horizon = 0.36 * H;
      const step = (2 * Math.PI) / N_BODIES;

      for (const b of bodiesRef.current) {
        const el = bodyElsRef.current[b.a];
        if (!el) continue;

        let phi = ((b.a - curRef.current) * step) % (2 * Math.PI);
        if (phi <= -Math.PI) phi += 2 * Math.PI;
        if (phi > Math.PI) phi -= 2 * Math.PI;
        if (phi <= -Math.PI) phi += 2 * Math.PI;

        const zDepth = R * (1 - Math.cos(phi));
        const persp = P / (P + zDepth);
        const sl = Math.abs(phi) / step;
        const scale = persp * (1 + (fs - 1) * Math.max(0, Math.min(1, 1 - sl)));
        const x = cx + R * Math.sin(phi) * persp;
        const feet = horizon + (floor - horizon) * persp;
        const bottom = H - feet;
        const blur = sl <= 1 ? 1.8 * sl : Math.min(1.8 + (sl - 1) * 2, 6.5);
        let opacity = Math.max(0, Math.min(1, (Math.cos(phi) + 0.55) / 0.3));

        const halfW = (bodyWidth * scale) / 2;
        if (x + halfW < -4 || x - halfW > W + 4) opacity = 0;
        if (isStillNow && sl < 0.02) opacity = 0;

        el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(
          2
        )}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(Math.round(scale * 1000));
        el.style.visibility = opacity < 0.01 ? "hidden" : "visible";
        el.style.pointerEvents = opacity < 0.5 ? "none" : "auto";
        el.style.filter = blur <= 0.05 ? "" : `blur(${blur.toFixed(1)}px)`;
      }
    } else {
      const ax = 0.3;
      const ay = 20;
      const sx = 0.32;
      const sy = 20;
      const sr = 0.76;

      for (const b of bodiesRef.current) {
        const el = bodyElsRef.current[b.a];
        if (!el) continue;
        const k = b.x;
        const x = W * (ax + sx * k);
        const bottom = ay + sy * k;
        const scale = Math.pow(sr, Math.max(0, k));
        let opacity =
          k < 0
            ? Math.max(0, 1 + k * 0.9)
            : k <= 3
            ? 1 - 0.13 * k
            : Math.max(0, 0.61 * (4 - k));
        const blur = k <= 0 ? 0 : Math.min(0.9 * k, 3.2);
        if (isStillNow && Math.abs(k) < 0.02) opacity = 0;

        el.style.transform = `translate3d(${x.toFixed(2)}px, ${(-bottom).toFixed(
          2
        )}px, 0) translateX(-50%) scale(${scale.toFixed(4)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(1000 - Math.round(10 * k));
        el.style.visibility = opacity < 0.01 ? "hidden" : "visible";
        el.style.pointerEvents = opacity < 0.5 ? "none" : "auto";
        el.style.filter = blur <= 0.05 ? "" : `blur(${blur.toFixed(1)}px)`;
      }
    }
  }, []);

  const kick = useCallback(() => {
    if (rafRef.current) return;
    lastTimeRef.current = 0;
    const step = (ts: number) => {
      rafRef.current = null;
      const dt = lastTimeRef.current
        ? Math.min(0.034, (ts - lastTimeRef.current) / 1000)
        : 1 / 60;
      lastTimeRef.current = ts;

      let moving = draggingRef.current;

      if (modeRef.current === "ring") {
        if (!draggingRef.current) {
          const h = dt / 3;
          for (let s = 0; s < 3; s++) {
            const acc =
              -K_SPRING * (curRef.current - targetRef.current) -
              C_DAMP * velRef.current;
            velRef.current += acc * h;
            curRef.current += velRef.current * h;
          }
          if (
            Math.abs(curRef.current - targetRef.current) <= 0.0005 &&
            Math.abs(velRef.current) <= 0.0005
          ) {
            curRef.current = targetRef.current;
            velRef.current = 0;
          } else {
            moving = true;
          }
        } else {
          curRef.current = targetRef.current;
          velRef.current = 0;
        }
      } else {
        const dragFrac = draggingRef.current
          ? targetRef.current - Math.round(targetRef.current)
          : 0;
        for (const b of bodiesRef.current) {
          const rawGoal =
            ((b.a - Math.round(targetRef.current)) % N_BODIES + N_BODIES) %
            N_BODIES;
          const goal = rawGoal - dragFrac;
          const tau = draggingRef.current
            ? 0.016
            : 0.03 + 0.04 * Math.min(rawGoal, 4);
          b.g += (goal - b.g) * (1 - Math.exp(-dt / tau));
          const h = dt / 3;
          for (let s = 0; s < 3; s++) {
            const acc = -K_SPRING * (b.x - b.g) - C_DAMP * b.vel;
            b.vel += acc * h;
            b.x += b.vel * h;
          }
          if (Math.abs(b.x - goal) > 0.001 || Math.abs(b.vel) > 0.001) {
            moving = true;
          } else if (!draggingRef.current) {
            b.x = goal;
            b.g = goal;
            b.vel = 0;
          }
        }
      }

      if (moving) {
        if (stillRef.current) {
          stillRef.current = false;
          setStill(false);
        }
        renderBodies(false);
        rafRef.current = requestAnimationFrame(step);
      } else {
        if (!stillRef.current) {
          stillRef.current = true;
          setStill(true);
        }
        renderBodies(true);
      }
    };
    rafRef.current = requestAnimationFrame(step);
  }, [renderBodies]);

  useEffect(() => {
    measure();
    kick();
    let resizeTimer: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        measure();
        renderBodies(stillRef.current);
      }, 120);
    };
    window.addEventListener("resize", onResize);
    const ro = new ResizeObserver(() => requestAnimationFrame(measure));
    if (stageRef.current) ro.observe(stageRef.current);
    return () => {
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      ro.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [kick, measure, renderBodies]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      measure();
      renderBodies(stillRef.current);
      if (lookPanelOpen && window.innerWidth < 1024) {
        panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
    return () => cancelAnimationFrame(id);
  }, [lookPanelOpen, measure, renderBodies]);

  const moveTo = useCallback(
    (T: number) => {
      targetRef.current = T;
      stillRef.current = false;
      setStill(false);
      setZoomed(false);
      setHotNum(null);
      setSwapOpenFor(null);
      setBundleMsg("");
      setActiveIndex(((T % N_LOOKS) + N_LOOKS) % N_LOOKS);
      kick();
    },
    [kick]
  );

  const next = useCallback(
    () => moveTo(Math.round(targetRef.current) + 1),
    [moveTo]
  );
  const prev = useCallback(
    () => moveTo(Math.round(targetRef.current) - 1),
    [moveTo]
  );
  const goToLook = useCallback(
    (i: number) => {
      let d = (((i - activeIndex) % N_LOOKS) + N_LOOKS) % N_LOOKS;
      if (d > 3) d -= 6;
      moveTo(Math.round(targetRef.current) + d);
    },
    [activeIndex, moveTo]
  );

  useEffect(() => {
    if (!playing || engaged || panelHover || zoomed) return;
    const t = setTimeout(() => {
      if (!draggingRef.current && !document.hidden) {
        next();
      }
    }, 5000);
    return () => clearTimeout(t);
  }, [playing, engaged, panelHover, zoomed, activeIndex, next]);

  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    t: number;
    active: boolean;
    abandoned: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (zoomed) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      t: targetRef.current,
      active: false,
      abandoned: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (zoomed) {
      if (cursorState.on) {
        setCursorState((c) => ({ ...c, on: false, view: false, link: false }));
      }
      return;
    }

    if (e.pointerType === "mouse" && stageRef.current) {
      const r = stageRef.current.getBoundingClientRect();
      const target = e.target as HTMLElement;
      const onZoom = !draggingRef.current && Boolean(target.closest("[data-rw-zoom]"));
      const onLink = !draggingRef.current && Boolean(target.closest("[data-rw-go]"));
      setCursorState({
        on: true,
        view: onZoom && !onLink,
        link: onLink,
        dragging: draggingRef.current,
        x: e.clientX - r.left,
        y: e.clientY - r.top,
      });
    }

    const ds = dragRef.current;
    if (!ds || e.pointerId !== ds.id || ds.abandoned) return;
    const dx = e.clientX - ds.startX;
    const dy = e.clientY - ds.startY;
    if (!ds.active) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        ds.abandoned = true;
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > 1.2 * Math.abs(dy)) {
        ds.active = true;
        draggingRef.current = true;
        stillRef.current = false;
        setStill(false);
        try {
          stageRef.current?.setPointerCapture(e.pointerId);
        } catch {}
      } else {
        return;
      }
    }
    targetRef.current = ds.t - dx / dimsRef.current.unit;
    kick();
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const ds = dragRef.current;
    if (!ds || e.pointerId !== ds.id) return;
    dragRef.current = null;
    if (!ds.active) return;
    draggingRef.current = false;
    const dx = e.clientX - ds.startX;
    const from = Math.round(ds.t);
    if (Math.abs(dx) > 36) {
      moveTo(from + (dx > 0 ? -1 : 1));
    } else {
      moveTo(from);
    }
  };

  const currentLook = resolvedLooks[activeIndex] || resolvedLooks[0];

  const getSize = (cardKey: string, prod: Product) =>
    selectedSizes[cardKey] || prod.sizes[0] || "M";

  const handleSingleAdd = (cardKey: string, prod: Product) => {
    if (!prod.in_stock || prod.stock_quantity <= 0) {
      showToast("This product is currently out of stock");
      return;
    }
    const size = getSize(cardKey, prod);
    addToCart(prod, size, 1);
    setAddedCards((prev) => ({ ...prev, [cardKey]: true }));
    setOpenPickers((prev) => ({ ...prev, [cardKey]: false }));
    setBundleMsg("");
  };

  const handleAddFullLook = () => {
    setEngaged(true);
    setPlaying(false);
    const pieces = currentLook.resolvedPieces;
    const inStockPieces = pieces.filter(
      (p) => p.product.in_stock && p.product.stock_quantity > 0
    );
    if (inStockPieces.length === 0) {
      setBundleMsg("All items in this look are currently out of stock.");
      return;
    }

    const untouched = inStockPieces.filter((p) => {
      const key = `${activeIndex}-${p.slotIdx}-${p.product.id}`;
      return !addedCards[key] && !selectedSizes[key];
    });

    if (untouched.length > 0) {
      const updates: Record<string, boolean> = {};
      untouched.forEach((p) => {
        updates[`${activeIndex}-${p.slotIdx}-${p.product.id}`] = true;
      });
      setOpenPickers((prev) => ({ ...prev, ...updates }));
      setBundleMsg(
        `Pick a size for: ${untouched.map((u) => u.product.name).join(", ")}`
      );
      return;
    }

    let addedAny = false;
    inStockPieces.forEach((p) => {
      const key = `${activeIndex}-${p.slotIdx}-${p.product.id}`;
      if (!addedCards[key]) {
        addToCart(p.product, getSize(key, p.product), 1);
        addedAny = true;
      }
    });
    if (addedAny) {
      const doneUpdates: Record<string, boolean> = {};
      const closeUpdates: Record<string, boolean> = {};
      inStockPieces.forEach((p) => {
        const key = `${activeIndex}-${p.slotIdx}-${p.product.id}`;
        doneUpdates[key] = true;
        closeUpdates[key] = false;
      });
      setAddedCards((prev) => ({ ...prev, ...doneUpdates }));
      setOpenPickers((prev) => ({ ...prev, ...closeUpdates }));
      setBundleMsg("");
    }
  };

  const isLookComplete =
    currentLook.resolvedPieces.length > 0 &&
    currentLook.resolvedPieces.every(
      (p) =>
        !p.product.in_stock ||
        addedCards[`${activeIndex}-${p.slotIdx}-${p.product.id}`]
    );

  return (
    <section
      id="runway"
      className="relative isolate bg-white text-[#151413] border-b border-[#e4e4e4]"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (zoomed) setZoomed(false);
          else if (lookPanelOpen) {
            setLookPanelOpen(false);
            setPanelHover(false);
          }
        }
      }}
    >
      <div className="min-h-[calc(100svh-76px)] lg:h-[calc(100svh-76px)] lg:min-h-[600px] flex flex-col">
        <div
          className={`flex-1 min-h-0 grid grid-cols-1 ${
            lookPanelOpen ? "lg:grid-cols-[minmax(0,1fr)_380px]" : ""
          }`}
        >
          {/* LEFT: 3D Runway Stage */}
          <div className="relative flex flex-col bg-white overflow-hidden min-h-[470px] sm:min-h-[540px] lg:min-h-0">
            {/* Title Row (hidden smoothly while zoomed) */}
            <div
              className={`px-5 sm:px-10 lg:px-14 pt-7 sm:pt-10 z-10 flex items-end justify-between gap-4 transition-opacity duration-200 ${
                zoomed ? "opacity-0 pointer-events-none" : "opacity-100"
              }`}
            >
              <div>
                <h1 className="text-[28px] sm:text-[42px] lg:text-[46px] font-normal leading-none tracking-[-0.02em] text-[#151413]">
                  Try the Look.
                </h1>
                <p className="mt-2.5 text-xs text-[#66625c]">
                  {lookPanelOpen
                    ? "Styled with JMG Shop pieces. Tap the center look to inspect pins or swap any cloth & pant on the right."
                    : "Touch or click any person on the runway to display their clothes."}
                </p>
              </div>
              <span className="hidden sm:inline-block text-[10px] tracking-[0.2em] uppercase text-[#66625c] font-semibold">
                JMG RUNWAY • {currentLook.num}
              </span>
            </div>

            {/* Interactive 3D Stage */}
            <div
              ref={stageRef}
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label="JMG Runway Look Carousel"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={() =>
                setCursorState((c) => ({ ...c, on: false, view: false, link: false }))
              }
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  next();
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  prev();
                }
              }}
              className={`relative flex-1 min-h-0 touch-pan-y select-none overflow-hidden outline-none ${
                !zoomed ? "lg:cursor-none" : ""
              }`}
            >
              {/* 12 Depth-Sorted Queue Bodies (hidden while popup is open) */}
              <div
                className={`absolute inset-0 transition-opacity duration-200 ${
                  zoomed ? "opacity-0 pointer-events-none" : "opacity-100"
                }`}
              >
                {bodiesRef.current.map((b) => {
                  const look = resolvedLooks[b.lookIdx];
                  const rank = (() => {
                    let r = ((b.a - activeIndex) % N_BODIES + N_BODIES) % N_BODIES;
                    if (mode === "ring" && r > 6) r -= 12;
                    return r;
                  })();
                  return (
                    <div
                      key={b.a}
                      ref={(el) => {
                        bodyElsRef.current[b.a] = el;
                      }}
                      className="absolute left-0 bottom-0 origin-bottom will-change-transform"
                      style={{ opacity: 0 }}
                    >
                      <span
                        className="absolute left-[58%] bottom-0 w-[150%] h-[32px] -translate-x-1/2 translate-y-1/2 blur-[2px] pointer-events-none"
                        style={{
                          background:
                            "radial-gradient(closest-side, rgb(20 16 12/.28), rgb(20 16 12/.12) 45%, rgb(20 16 12/0))",
                        }}
                      />
                      <div
                        className="relative"
                        style={{ height: `${stageDims.modelH}px`, aspectRatio: "0.5625" }}
                      >
                        <img
                          src={look.model640}
                          srcSet={`${look.model640} 640w, ${look.model1080} 1080w`}
                          sizes="(min-width: 1400px) 440px, 320px"
                          alt={look.name}
                          draggable={false}
                          className="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none"
                        />
                        <button
                          type="button"
                          data-rw-go={b.a}
                          aria-label={`Select Look ${look.num}: ${look.name}`}
                          tabIndex={-1}
                          onClick={() => {
                            setEngaged(true);
                            setPlaying(false);
                            if (rank === 0) {
                              if (!lookPanelOpen) {
                                setLookPanelOpen(true);
                              } else {
                                setCursorState((c) => ({ ...c, on: false }));
                                setZoomed(true);
                              }
                            } else if (Math.abs(rank) < 6) {
                              setLookPanelOpen(true);
                              moveTo(Math.round(targetRef.current) + rank);
                            }
                          }}
                          className="absolute inset-0 z-10 bg-transparent border-0 outline-none focus:outline-none cursor-pointer"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Front Hero Overlay (hidden cleanly when zoomed so NO double image or focus box appears!) */}
              <div
                className={`absolute inset-0 pointer-events-none z-[1500] transition-opacity duration-200 ${
                  zoomed ? "opacity-0 invisible" : "opacity-100 visible"
                }`}
              >
                {resolvedLooks.map((look, idx) => {
                  const isActive = idx === activeIndex && still && !zoomed;
                  return (
                    <div
                      key={look.num}
                      className={`absolute bottom-[30px] origin-bottom transition-none ${
                        isActive
                          ? "opacity-100 visible pointer-events-auto"
                          : "opacity-0 invisible pointer-events-none"
                      }`}
                      style={{
                        left: mode === "ring" ? "50%" : "30%",
                        transform: `translateX(-50%) scale(${
                          mode === "ring" ? 1.08 : 1
                        })`,
                      }}
                    >
                      <span
                        className="absolute left-[58%] bottom-0 w-[150%] h-[34px] -translate-x-1/2 translate-y-1/2 blur-[2px] pointer-events-none"
                        style={{
                          background:
                            "radial-gradient(closest-side, rgb(20 16 12/.30), rgb(20 16 12/.14) 45%, rgb(20 16 12/0))",
                        }}
                      />
                      <div
                        className="relative"
                        style={{ height: `${stageDims.modelH}px`, aspectRatio: "0.5625" }}
                      >
                        <img
                          src={look.model640}
                          srcSet={`${look.model640} 640w, ${look.model1080} 1080w`}
                          sizes="(min-width: 1400px) 460px, 340px"
                          alt={look.name}
                          draggable={false}
                          className="absolute inset-0 w-full h-full object-contain object-bottom pointer-events-none"
                        />
                        <button
                          type="button"
                          data-rw-zoom
                          aria-label={
                            lookPanelOpen
                              ? `View look: ${look.name}`
                              : `Show clothes for: ${look.name}`
                          }
                          onClick={(e) => {
                            e.currentTarget.blur();
                            setEngaged(true);
                            setPlaying(false);
                            if (!lookPanelOpen) {
                              setLookPanelOpen(true);
                            } else {
                              setCursorState((c) => ({ ...c, on: false }));
                              setZoomed(true);
                            }
                          }}
                          className="absolute inset-0 z-10 bg-transparent border-0 outline-none focus:outline-none focus-visible:outline-none cursor-zoom-in"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Custom Desktop Drag/View Cursor (hidden when zoomed) */}
              {!zoomed && cursorState.on && (
                <div
                  aria-hidden="true"
                  className="hidden lg:block absolute top-0 left-0 w-0 h-0 z-[1700] pointer-events-none"
                  style={{
                    transform: `translate3d(${cursorState.x}px, ${cursorState.y}px, 0)`,
                  }}
                >
                  <div
                    className={`absolute -left-[42px] -top-[42px] w-[84px] h-[84px] rounded-full grid place-items-center transition-transform duration-300 backdrop-blur-[6px] ${
                      cursorState.link
                        ? "scale-[0.22] bg-[#0e0e0e] border-transparent text-white"
                        : cursorState.dragging
                        ? "scale-75 bg-[#0e0e0e] border border-[#0e0e0e] text-white"
                        : "scale-100 bg-white/45 border border-[#151413]/30 text-[#151413]"
                    }`}
                  >
                    {!cursorState.link && (
                      <span className="text-[10px] tracking-[0.24em] pl-[0.24em] uppercase">
                        {cursorState.view && !cursorState.dragging
                          ? lookPanelOpen
                            ? "View"
                            : "Look"
                          : "Drag"}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Controls Row */}
            <div className="px-5 sm:px-11 pb-6 pt-1 flex items-center gap-4 z-10">
              <button
                type="button"
                onClick={prev}
                aria-label="Previous look"
                className="w-10 h-10 grid place-items-center hover:-translate-x-1 transition-transform text-[#151413]"
              >
                <ArrowLeft size={18} strokeWidth={1.3} />
              </button>

              <div className="flex-1 flex items-center gap-1.5 min-w-0">
                {resolvedLooks.map((look, idx) => {
                  const isCurr = idx === activeIndex;
                  const isPast = idx < activeIndex;
                  return (
                    <button
                      key={look.num}
                      type="button"
                      onClick={() => goToLook(idx)}
                      aria-current={isCurr ? "true" : "false"}
                      aria-label={`Look ${look.num}: ${look.name}`}
                      className={`h-10 flex flex-col justify-center gap-2 text-left transition-all duration-500 ${
                        isCurr
                          ? "flex-[0_0_160px] sm:flex-[0_0_190px] text-[#151413]"
                          : "flex-[0_1_44px] min-w-[14px] text-[#66625c] hover:text-[#151413]"
                      }`}
                    >
                      <span className="block w-full h-[2px] bg-[#151413]/15 relative overflow-hidden">
                        <span
                          className={`absolute inset-0 bg-[#151413] origin-left transition-transform duration-700 ${
                            isCurr
                              ? "scale-x-100"
                              : isPast
                              ? "scale-x-100 opacity-35"
                              : "scale-x-0"
                          }`}
                        />
                      </span>
                      <span className="text-[10px] tracking-[0.12em] tabular-nums whitespace-nowrap overflow-hidden text-ellipsis">
                        {look.num}
                        {isCurr && (
                          <span className="ml-2 font-medium">{look.name}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!playing) setEngaged(false);
                  setPlaying((p) => !p);
                }}
                aria-label={playing && !engaged ? "Pause autoplay" : "Play autoplay"}
                className="w-10 h-10 grid place-items-center text-[#151413]"
              >
                {playing && !engaged ? (
                  <Pause size={14} fill="currentColor" />
                ) : (
                  <Play size={14} fill="currentColor" />
                )}
              </button>

              <button
                type="button"
                onClick={next}
                aria-label="Next look"
                className="w-10 h-10 grid place-items-center hover:translate-x-1 transition-transform text-[#151413]"
              >
                <ArrowRight size={18} strokeWidth={1.3} />
              </button>
            </div>

            {/* VIEW LOOK LIGHTBOX POPUP (z-[2000] sits strictly above z-[1500] runway heroes!) */}
            {zoomed && (
              <div
                role="dialog"
                aria-modal="false"
                aria-label={`View look: ${currentLook.name}`}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setZoomed(false);
                }}
                className="absolute inset-0 z-[2000] bg-white flex flex-col justify-between p-6 sm:p-10 cursor-zoom-out"
              >
                <div className="flex items-center justify-between z-10">
                  <div>
                    <div className="text-[10px] tracking-[0.2em] uppercase text-[#66625c]">
                      Look {currentLook.num}
                    </div>
                    <div className="text-lg font-medium text-[#151413]">
                      {currentLook.name}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setZoomed(false)}
                    aria-label="Close look view"
                    className="w-11 h-11 rounded-full border border-[#151413]/25 bg-white/80 grid place-items-center hover:rotate-90 hover:border-[#151413] transition-all cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div
                  className="relative flex-1 flex items-end justify-center min-h-0"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setZoomed(false);
                  }}
                >
                  <div
                    className="relative h-full max-h-[520px] cursor-default"
                    style={{ aspectRatio: "0.5625" }}
                  >
                    <img
                      src={currentLook.model1080}
                      alt={currentLook.name}
                      className="w-full h-full object-contain object-bottom"
                    />
                    {currentLook.resolvedPieces.map((piece) => {
                      const isHot = hotNum === piece.num;
                      return (
                        <button
                          key={piece.num}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setHotNum(piece.num);
                            setOpenPickers((prev) => ({
                              ...prev,
                              [`${activeIndex}-${piece.slotIdx}-${piece.product.id}`]: true,
                            }));
                          }}
                          style={{
                            left: `${piece.left}%`,
                            top: `${piece.top}%`,
                          }}
                          aria-label={`${piece.num}: ${piece.product.name}`}
                          className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 grid place-items-center group outline-none"
                        >
                          <span
                            className={`w-6 h-6 rounded-full grid place-items-center text-[11px] font-semibold shadow-md transition-transform ${
                              isHot
                                ? "bg-[#0e0e0e] text-white scale-125"
                                : "bg-white/95 text-[#151413] group-hover:scale-125 group-hover:bg-[#0e0e0e] group-hover:text-white"
                            }`}
                          >
                            {piece.num}
                          </span>
                          <span
                            className={`absolute left-9 top-1/2 -translate-y-1/2 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-medium bg-white/95 backdrop-blur-md shadow-md border border-[#e5e5e5] transition-opacity ${
                              isHot
                                ? "opacity-100"
                                : "opacity-0 group-hover:opacity-100 pointer-events-none"
                            }`}
                          >
                            {piece.product.name} — ₹{piece.product.price.toLocaleString("en-IN")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="text-center text-[10px] tracking-[0.2em] uppercase text-[#66625c]">
                  Tap a numbered pin to highlight &amp; pick size
                </p>
              </div>
            )}
          </div>

          {/* RIGHT PANEL: "In this look" (Revealed when someone touches/clicks a person on the runway) */}
          {lookPanelOpen && (
            <aside
              ref={panelRef}
              onMouseEnter={() => setPanelHover(true)}
              onMouseLeave={() => setPanelHover(false)}
              className="bg-white border-t lg:border-t-0 lg:border-l border-[#c8c8c8] flex flex-col min-h-0"
            >
              <div className="px-6 sm:px-8 pt-7 pb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[18px] font-normal text-[#151413]">
                    In this look
                  </h2>
                  <span className="text-[10px] tracking-[0.16em] uppercase text-[#66625c]">
                    {currentLook.resolvedPieces.length} pieces • {currentLook.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLookPanelOpen(false);
                    setZoomed(false);
                    setPanelHover(false);
                  }}
                  aria-label="Hide runway clothes panel"
                  className="w-8 h-8 rounded-full border border-[#d4d4d4] grid place-items-center text-[#151413] hover:border-[#151413] transition-colors"
                >
                  <X size={14} />
                </button>
              </div>

            <ul className="flex-1 overflow-y-auto px-6 sm:px-8 divide-y divide-[#c8c8c8] border-t border-b border-[#c8c8c8]">
              {currentLook.resolvedPieces.map((piece) => {
                const prod = piece.product;
                const cardKey = `${activeIndex}-${piece.slotIdx}-${prod.id}`;
                const swapKey = `${activeIndex}-${piece.slotIdx}`;
                const isPicking = Boolean(openPickers[cardKey]);
                const isAdded = Boolean(addedCards[cardKey]);
                const isHot = hotNum === piece.num;
                const outOfStock = !prod.in_stock || prod.stock_quantity <= 0;
                const activeSize = getSize(cardKey, prod);
                const wished = isWishlisted(prod.id);
                const isSwapping = swapOpenFor === swapKey;

                return (
                  <li
                    key={cardKey}
                    onMouseEnter={() => setHotNum(piece.num)}
                    onMouseLeave={() => setHotNum(null)}
                    className={`relative py-4 transition-colors ${
                      isHot ? "bg-[#fafafa]" : ""
                    }`}
                  >
                    {piece.tag && (
                      <span className="absolute top-2.5 left-2 z-10 bg-[#151413] text-white text-[9px] font-semibold tracking-[0.14em] uppercase px-1.5 py-0.5">
                        {piece.tag}
                      </span>
                    )}

                    <div className="grid grid-cols-[84px_minmax(0,1fr)_40px] gap-4 items-center">
                      <Link
                        href={`/product/${prod.slug}`}
                        className="relative aspect-[4/5] bg-[#f5f5f5] overflow-hidden block group"
                      >
                        <img
                          src={prod.image_url}
                          alt={prod.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <span
                          className={`absolute top-1.5 right-1.5 w-5 h-5 rounded-full grid place-items-center text-[10px] font-semibold ${
                            isHot
                              ? "bg-[#0e0e0e] text-white"
                              : "bg-white/90 text-[#151413]"
                          }`}
                        >
                          {piece.num}
                        </span>
                      </Link>

                      <div className="min-w-0 flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] tracking-[0.14em] uppercase text-[#66625c]">
                            JMG STUDIO
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEngaged(true);
                                setPlaying(false);
                                setSwapOpenFor(isSwapping ? null : swapKey);
                              }}
                              title="Style with another JMG piece"
                              className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#66625c] hover:text-[#151413]"
                            >
                              <RefreshCw size={10} /> Style
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleWishlist(prod.id)}
                              aria-label={`Save ${prod.name} to wishlist`}
                              className={`p-0.5 ${
                                wished
                                  ? "text-[#c92027]"
                                  : "text-[#9c9c9c] hover:text-[#151413]"
                              }`}
                            >
                              <Heart
                                size={13}
                                fill={wished ? "currentColor" : "none"}
                              />
                            </button>
                          </div>
                        </div>

                        <Link
                          href={`/product/${prod.slug}`}
                          className="text-[13px] font-medium text-[#151413] hover:underline underline-offset-4 truncate"
                        >
                          {prod.name}
                        </Link>

                        <div className="flex items-center gap-2 text-xs tabular-nums">
                          <span className="font-semibold">
                            ₹{prod.price.toLocaleString("en-IN")}
                          </span>
                          {outOfStock ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[#c92027]">
                              Out of Stock
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#66625c]">
                              In Stock
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => {
                          setEngaged(true);
                          setPlaying(false);
                          if (isAdded) return;
                          setOpenPickers((prev) => ({
                            ...prev,
                            [cardKey]: !prev[cardKey],
                          }));
                        }}
                        aria-label={`Select size for ${prod.name}`}
                        className={`w-10 h-10 grid place-items-center transition-transform ${
                          outOfStock
                            ? "opacity-30 cursor-not-allowed"
                            : isPicking
                            ? "rotate-45 text-[#151413]"
                            : "text-[#151413] hover:scale-110"
                        }`}
                      >
                        {isAdded ? (
                          <Check size={18} className="text-[#151413]" />
                        ) : (
                          <Plus size={18} strokeWidth={1.4} />
                        )}
                      </button>
                    </div>

                    {/* Customer Piece Styler / Swapper */}
                    {isSwapping && (
                      <div className="mt-3 pt-3 border-t border-[#ececec] space-y-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#66625c]">
                          Style slot #{piece.num} from JMG Shop:
                        </div>
                        <select
                          value={prod.id}
                          onChange={(e) => {
                            setCustomSwaps((prev) => ({
                              ...prev,
                              [swapKey]: e.target.value,
                            }));
                            setSwapOpenFor(null);
                            showToast("Look styled with your JMG selection");
                          }}
                          className="w-full h-9 px-2.5 text-xs border border-[#d4d4d4] bg-[#fafafa] outline-none"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — ₹{p.price.toLocaleString("en-IN")}{" "}
                              {!p.in_stock ? "(Out of stock)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Inline Size Picker */}
                    {isPicking && !outOfStock && (
                      <div className="mt-4 pt-3 border-t border-[#ececec] space-y-3">
                        <div className="text-[11px] text-[#151413]">
                          Size ({activeSize})
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {prod.sizes.map((sz) => {
                            const selected = activeSize === sz;
                            return (
                              <button
                                key={sz}
                                type="button"
                                onClick={() =>
                                  setSelectedSizes((prev) => ({
                                    ...prev,
                                    [cardKey]: sz,
                                  }))
                                }
                                className={`min-w-[42px] h-9 px-3 rounded-full text-[11px] border transition-colors ${
                                  selected
                                    ? "bg-[#151413] text-white border-[#151413]"
                                    : "bg-transparent text-[#151413] border-[#c8c8c8] hover:border-[#151413]"
                                }`}
                              >
                                {sz}
                              </button>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSingleAdd(cardKey, prod)}
                          className="w-full h-11 bg-[#151413] text-white text-[11px] font-medium tracking-[0.06em] uppercase hover:bg-[#2a2a2a] transition-colors"
                        >
                          Add to bag — ₹{prod.price.toLocaleString("en-IN")}
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Bundle Footer */}
            <div className="px-6 sm:px-8 py-5 bg-white space-y-3.5">
              {bundleMsg && (
                <p
                  role="status"
                  className="text-[11px] text-[#c92027] font-medium leading-snug"
                >
                  {bundleMsg}
                </p>
              )}

              <div className="flex items-end justify-between gap-3">
                <div>
                  <div className="text-[13px] font-medium text-[#151413]">
                    Complete the look
                  </div>
                  <div className="text-[11px] text-[#66625c]">
                    Bundle all {currentLook.resolvedPieces.length} JMG pieces seamlessly
                  </div>
                </div>
                <div className="flex items-baseline gap-2 tabular-nums whitespace-nowrap">
                  <s className="text-[11px] text-[#66625c]">
                    ₹{currentLook.bundleMrp.toLocaleString("en-IN")}
                  </s>
                  <strong className="text-base font-normal text-[#151413]">
                    ₹{currentLook.bundleSale.toLocaleString("en-IN")}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddFullLook}
                className={`w-full h-13 py-3.5 px-5 flex items-center justify-center gap-3 text-[13px] font-medium transition-all ${
                  isLookComplete
                    ? "bg-[#0e0e0e] text-white"
                    : "bg-[#151413] text-white hover:-translate-y-0.5"
                }`}
              >
                <span>
                  {isLookComplete ? "Full look in your bag" : "Add full look to bag"}
                </span>
                {!isLookComplete && <ArrowRight size={16} strokeWidth={1.4} />}
              </button>
            </div>
            </aside>
          )}
        </div>
      </div>
    </section>
  );
}
