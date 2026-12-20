"use client";

import { useSyncExternalStore } from "react";

// «Editar cantidades con − y +» del inventario: preferencia de este navegador, encendida si no se ha tocado
const KEY = "inventory-steps";
const EVENT = "inventory-steps-change";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
function read() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export const useQuantitySteps = () => useSyncExternalStore(subscribe, read, () => true);

export function setQuantitySteps(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Sin almacenamiento (modo privado) se queda como estaba
  }
  window.dispatchEvent(new Event(EVENT));
}
