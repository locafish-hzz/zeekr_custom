class Zeekr3DCard extends HTMLElement {
  setConfig(config) {
    if (!config.entity) {
      throw new Error("zeekr-3d-card requires an entity");
    }
    this._config = {
      // `url` may be omitted: the card resolves the viewer from the vehicle's
      // `model_url` attribute (published by the integration's vehicle
      // profile), falling back to a name-based guess.  An explicit `url`
      // always wins.
      url: "",
      height: "520px",
      ...config,
    };
    this._resolvedUrl = this._config.url || "";
    this._lastEntityRef = undefined;
    this._modelReloadUnsub = null;

    this.innerHTML = `
      <ha-card>
        <div class="zeekr-3d-frame">
          <iframe title="Zeekr 3D" allow="fullscreen"></iframe>
        </div>
      </ha-card>
    `;

    const style = document.createElement("style");
    style.textContent = `
      .zeekr-3d-frame {
        width: 100%;
        height: var(--zeekr-3d-height, 520px);
        overflow: hidden;
        border-radius: 8px;
        background: #dce9ee;
      }

      iframe {
        display: block;
        width: 100%;
        height: 100%;
        border: 0;
      }
    `;
    this.appendChild(style);

    this._iframe = this.querySelector("iframe");
    this._iframe.addEventListener("load", () => this._postState());
    this.style.setProperty("--zeekr-3d-height", this._config.height);
    if (this._resolvedUrl) {
      this._setIframeSrc(this._resolvedUrl);
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config?.entity) {
      return;
    }
    // The first `hass` arrives after `connectedCallback`, and it is also
    // where `hass.connection` becomes available, so (re)subscribe here.
    if (!this._modelReloadUnsub && this.isConnected) {
      this._subscribeModelReload();
    }
    // HA recreates the entity object on every state change, so reference
    // equality is a correct cheap way to skip unrelated entity updates.
    const entity = hass?.states?.[this._config.entity];
    if (entity === this._lastEntityRef) {
      return;
    }
    this._lastEntityRef = entity;
    this._postState();
  }

  connectedCallback() {
    // Listen for zeekr_custom.reload_model: the integration fires
    // `zeekr_custom_model_reload` on the HA bus, and the frontend's
    // `hass.connection.subscribeEvents` delivers it here.  The card then
    // hard-reloads the iframe with a fresh cache-busting value without the
    // user reloading the whole dashboard.
    this._subscribeModelReload();
  }

  disconnectedCallback() {
    this._unsubscribeModelReload();
  }

  async _subscribeModelReload() {
    if (this._modelReloadUnsub || !this._hass?.connection?.subscribeEvents) {
      return;
    }
    try {
      this._modelReloadUnsub = await this._hass.connection.subscribeEvents(
        (event) => {
          const cacheBust = event?.data?.cache_bust;
          if (this._resolvedUrl) {
            this._setIframeSrc(this._resolvedUrl, cacheBust);
          }
        },
        "zeekr_custom_model_reload",
      );
    } catch (err) {
      // The websocket may not be ready yet; hass will trigger a retry.
      console.warn("[zeekr-3d-card] model reload subscription failed", err);
    }
  }

  _unsubscribeModelReload() {
    if (this._modelReloadUnsub) {
      this._modelReloadUnsub();
      this._modelReloadUnsub = null;
    }
  }

  _setIframeSrc(baseUrl, cacheBust) {
    // Give the iframe URL an auto timestamp so HA / the browser do not cache
    // an old model.html.  A `?v=xxx` in the yaml still works; append `&_t=`.
    const sep = baseUrl.includes("?") ? "&" : "?";
    const stamp =
      cacheBust !== undefined && cacheBust !== null
        ? `_t=${Date.now()}-${cacheBust}`
        : `_t=${Date.now()}`;
    this._resolvedUrl = baseUrl;
    this._iframe.src = `${baseUrl}${sep}${stamp}`;
  }

  _modelUrlForName(name) {
    const modelName = String(name || "").toLowerCase();
    if (modelName.includes("001")) {
      return "/zeekr_custom_static/model/zeekr_001/index.html";
    }
    return "/zeekr_custom_static/model/zeekr_7x/index.html";
  }

  _resolveModelUrl(attrs) {
    // Prefer the integration-provided `model_url` (single source of truth in
    // zeekr_api/vehicle_profile.py); fall back to the name heuristic.
    const fromProfile = attrs.model_url;
    if (fromProfile) {
      return fromProfile;
    }
    return this._modelUrlForName(attrs.model_name || attrs.model);
  }

  getCardSize() {
    return 6;
  }

  _postState() {
    if (!this._hass || !this._iframe?.contentWindow || !this._config?.entity) {
      return;
    }

    const entity = this._hass.states[this._config.entity];
    if (!entity) {
      return;
    }

    const attrs = entity.attributes || {};

    // Resolve the viewer URL once the vehicle's profile is known.  An
    // explicit `url` in the card config always wins.
    if (!this._config.url) {
      const desired = this._resolveModelUrl(attrs);
      if (desired && desired !== this._resolvedUrl) {
        this._setIframeSrc(desired);
      }
    }
    const state = {
      model: attrs.model_name || attrs.model || "极氪 7X",
      display: entity.state || "parked",
      range: attrs.range_km ?? "--",
      soc: attrs.battery_level ?? "--",
      charging: this._bool(attrs.is_charging),
      plugged: this._bool(attrs.is_plugged_in),
      chargeLid: this._bool(attrs.charge_lid_open),
      unlocked: this._bool(attrs.is_unlocked),
      lockKnown: attrs.is_unlocked !== undefined && attrs.is_unlocked !== null,
      trunk: this._bool(attrs.trunk_open),
      hood: this._bool(attrs.engine_hood_open),
      sunroof: this._bool(attrs.sunroof_open),
      sunroofPosition: this._number(attrs.sunroof_position),
      rearSunshade: this._bool(attrs.rear_sunshade_open),
      rearSunshadePosition: this._number(attrs.rear_sunshade_position),
      doors: {
        df: this._bool(attrs.door_driver_front),
        dr: this._bool(attrs.door_driver_rear),
        pf: this._bool(attrs.door_passenger_front),
        pr: this._bool(attrs.door_passenger_rear),
      },
      doorPositions: {
        df: this._number(attrs.door_driver_front_position),
        dr: this._number(attrs.door_driver_rear_position),
        pf: this._number(attrs.door_passenger_front_position),
        pr: this._number(attrs.door_passenger_rear_position),
      },
      windows: {
        df: this._bool(attrs.window_driver_front),
        dr: this._bool(attrs.window_driver_rear),
        pf: this._bool(attrs.window_passenger_front),
        pr: this._bool(attrs.window_passenger_rear),
      },
      windowPositions: {
        df: this._number(attrs.window_driver_front_position),
        dr: this._number(attrs.window_driver_rear_position),
        pf: this._number(attrs.window_passenger_front_position),
        pr: this._number(attrs.window_passenger_rear_position),
      },
    };

    this._iframe.contentWindow.postMessage(
      {
        type: "zeekr-7x-state",
        state,
      },
      window.location.origin,
    );
  }

  _bool(value) {
    return value === true || value === "true" || value === "on" || value === "1";
  }

  _number(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  }
}

customElements.define("zeekr-3d-card", Zeekr3DCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "zeekr-3d-card",
  name: "Zeekr 3D Card",
  description: "Rotatable Zeekr model driven by zeekr_custom display_state attributes.",
});
