import {
  Context,
  Deferred,
  Effect,
  Layer,
  LayerMap,
  MutableHashMap,
  Option,
  RcMap,
  Scope,
} from "effect"
import { LayerNode } from "@opencode-ai/util/effect/layer-node"
import { Node } from "@opencode-ai/util/effect/app-node"
import { Location } from "./location.js"
import type { LocationError, LocationServices } from "./location-services.js"

export interface Interface extends LayerMap.LayerMap<Location.Ref, LocationServices, LocationError> {
  // Non-building queries: `has` reports whether a runtime is materialized, `peek` returns the
  // cached context for passive readers that must not boot watchers/LSP/MCP/VCS as a side effect.
  readonly has: (ref: Location.Ref) => Effect.Effect<boolean>
  readonly peek: (
    ref: Location.Ref,
  ) => Effect.Effect<Option.Option<Context.Context<LocationServices>>, LocationError, Scope.Scope>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/example/LocationServiceMap") {
  static get(ref: Location.Ref) {
    return Layer.unwrap(Effect.map(Service, (locations) => locations.get(ref)))
  }
}

/**
 * Wraps a raw LayerMap with the non-building `has`/`peek` queries. `canonical` normalizes refs to
 * the RcMap's stored key form; the production map passes its canonicalization, tests use identity.
 */
export function withLocationQueries(
  inner: LayerMap.LayerMap<Location.Ref, LocationServices, LocationError>,
  canonical: (ref: Location.Ref) => Location.Ref = (ref) => ref,
): Interface {
  return {
    ...inner,
    get: (ref) => inner.get(canonical(ref)),
    contextEffect: (ref) => inner.contextEffect(canonical(ref)),
    invalidate: (ref) => inner.invalidate(canonical(ref)),
    has: (ref) => RcMap.has(inner.rcMap, canonical(ref)),
    peek: (ref) => peekCached(inner.rcMap, canonical(ref)),
  }
}

// Returns the cached context only when the runtime already finished building, so joining a peek
// never starts watchers/LSP/MCP/VCS. The re-get through the RcMap keeps the entry's reference
// count covering the caller for the request scope; if the entry is invalidated between the checks
// the rebuild is indistinguishable from one triggered by a concurrent writer.
const peekCached = <K, A, E>(rcMap: RcMap.RcMap<K, A, E>, key: K) =>
  Effect.suspend(() => {
    const state = rcMap.state
    if (state._tag !== "Open") return Effect.succeed(Option.none())
    const entry = MutableHashMap.get(state.map, key)
    if (entry._tag === "None" || !Deferred.isDoneUnsafe(entry.value.deferred)) return Effect.succeed(Option.none())
    return Effect.map(RcMap.get(rcMap, key), Option.some)
  })

export const node = LayerNode.unbound(Service, Node.tags.values.global)

export * as LocationServiceMap from "./location-service-map.js"
