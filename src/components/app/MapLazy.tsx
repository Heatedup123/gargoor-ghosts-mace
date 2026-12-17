import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import type { MapViewProps } from "./MapView";

const MapView = lazy(() => import("./MapView"));

const Skeleton = ({ className }: { className?: string | undefined }) => (
  <div className={`${className ?? "size-full"} animate-pulse bg-sea-soft`} aria-label="Loading map" />
);

export function MapLazy(props: MapViewProps) {
  return (
    <ClientOnly fallback={<Skeleton className={props.className} />}>
      <Suspense fallback={<Skeleton className={props.className} />}>
        <MapView {...props} />
      </Suspense>
    </ClientOnly>
  );
}
