// The Zigbee and Thread mesh map (#625): its switch on this device (kept as "home3d.mesh"). Tiny and free of other
// code, so the panel and the settings rows read it without the layer's chunk (components/mesh-panel.ts).

export const MESH_KEY = "mesh";

/** The layer shows only for a Home Assistant admin (the networks' commands need one) and only in 3D. */
export const meshAllowed = (hass: { user?: { is_admin: boolean } } | undefined): boolean => hass?.user?.is_admin === true;
