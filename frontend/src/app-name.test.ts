// The names a TV shows (#800): titles, apps and inputs, never the id of an app.

import assert from "node:assert/strict";
import { test } from "node:test";
import { appOf, isAppId, shownOn, tvInUse } from "./app-name.ts";
import { stateText } from "./markers.ts";
import type { HassEntity } from "./types.ts";

const tv = (state: string, attributes: Record<string, unknown> = {}): HassEntity => ({ entity_id: "media_player.tv", state, attributes, last_changed: "", last_updated: "" }) as unknown as HassEntity;

test("ids of apps are told from names, titles and inputs", () => {
  for (const id of ["org.litefin.app", "com.netflix.ninja", "org.litefin.app.MainActivity-org.litefin.app", "com.apple.TVWatchList", "3201907018807", "de.zdf"]) assert.ok(isAppId(id), id);
  for (const name of ["Netflix", "TV/HDMI", "HDMI 1", "Dr. No", "waipu.tv", "Mr. Robot", "S.W.A.T.", "Music Assistant Queue", "9.1.1", "Disney+", "24"]) assert.ok(!isAppId(name), name);
});

test("the app's own name first, then the known ones; an unknown id gives nothing", () => {
  assert.equal(appOf(tv("on", { app_name: "Litefin", app_id: "org.litefin.app.MainActivity-org.litefin.app" })), "Litefin");
  assert.equal(appOf(tv("on", { app_name: "com.netflix.ninja" })), "Netflix");
  assert.equal(appOf(tv("on", { app_id: "com.google.android.youtube.tv" })), "YouTube");
  assert.equal(appOf(tv("idle", { source: "com.plexapp.android" })), "Plex");
  assert.equal(appOf(tv("on", { app_id: "org.jellyfin.androidtv" })), "Jellyfin");
  assert.equal(appOf(tv("on", { app_id: "com.amazon.amazonvideo.livingroom" })), "Prime Video");
  assert.equal(appOf(tv("on", { app_id: "com.example.thing", app_name: "com.example.thing" })), "");
  assert.equal(appOf(tv("on", { app_id: "com.google.android.apps.tv.launcherx" })), "");
  assert.equal(appOf(tv("idle", { app_name: "Backdrop" })), "");
});

test("title, app, input – and the state's word when there is only an id", () => {
  assert.equal(shownOn(tv("playing", { media_title: "Sample Film", app_name: "Films" })), "Sample Film");
  assert.equal(stateText(undefined, tv("on", { app_name: "com.example.thing", app_id: "com.example.thing", source: "com.example.thing" })), "On");
  assert.equal(stateText(undefined, tv("on", { app_name: "org.litefin.app" })), "Litefin");
  assert.equal(stateText(undefined, tv("on", { source: "HDMI 1" })), "HDMI 1");
});

test("a TV that says only on or idle is watched while an app runs that is not its home screen", () => {
  assert.ok(tvInUse(tv("idle", { app_id: "org.litefin.app" })));
  assert.ok(tvInUse(tv("on", { app_id: "com.example.thing" })));
  assert.ok(tvInUse(tv("on", { source: "HDMI 1" })));
  assert.ok(!tvInUse(tv("on", { app_id: "com.google.android.tvlauncher" })));
  assert.ok(!tvInUse(tv("idle")) && !tvInUse(tv("on")) && !tvInUse(tv("off", { app_id: "org.litefin.app" })));
});
