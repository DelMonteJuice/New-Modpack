// ============================================================================
// 99_suppress_ec2_popup.js — Suppresses the "Enhanced Celestials 2 is here!"
// announcement screen in Enhanced Celestials 6.0.2.6 (NeoForge 1.21.1 / KubeJS 7)
// Place in: kubejs/client_scripts/99_suppress_ec2_popup.js (on clients!)
// ============================================================================

(function () {
  var _EcScreenOpening = null;
  var _EcEventPriority = null;
  var _EcMinecraft = null;
  var _EcTitleScreen = null;

  try { _EcScreenOpening = Java.loadClass('net.neoforged.neoforge.client.event.ScreenEvent$Opening'); } catch (e) {}
  try { _EcEventPriority = Java.loadClass('net.neoforged.bus.api.EventPriority'); } catch (e) {}
  try { _EcMinecraft = Java.loadClass('net.minecraft.client.Minecraft'); } catch (e) {}
  try { _EcTitleScreen = Java.loadClass('net.minecraft.client.gui.screens.TitleScreen'); } catch (e) {}

  var _ecPreOpenScreen = null;
  var _ecSuppressing = false;

  function isEc2AnnouncementScreen(screen) {
    if (screen == null) return false;
    try {
      var cls = String(screen.getClass().getName() || '').toLowerCase();
      if (cls.includes('enhancedcelestials') && !cls.includes('config') &&
          (cls.includes('announce') || cls.includes('ec2') || cls.includes('update') || cls.includes('notice') || cls.includes('promo') || cls.includes('popup') || cls.includes('migration'))) {
        return true;
      }
    } catch (e1) {}
    try {
      var titleObj = typeof screen.getTitle === 'function' ? screen.getTitle() : null;
      if (titleObj != null) {
        var tStr = (typeof titleObj.getString === 'function' ? String(titleObj.getString()) : String(titleObj)).toLowerCase();
        if (tStr.includes('enhanced celestials 2')) return true;
      }
    } catch (e2) {}
    return false;
  }

  function handleEc2PreOpen(event) {
    try {
      if (_ecSuppressing) return;
      var s = event.getNewScreen();
      _ecPreOpenScreen = isEc2AnnouncementScreen(s) ? null : s;
    } catch (e) {
      _ecPreOpenScreen = null;
    }
  }

  function handleEc2Suppress(event) {
    if (_ecSuppressing) return;
    try {
      var newScr = event.getNewScreen();
      if (!isEc2AnnouncementScreen(newScr)) return;

      _ecSuppressing = true;
      try {
        // Case 1: Enhanced Celestials replaced the original screen during ScreenEvent.Opening -> restore original!
        if (_ecPreOpenScreen != null && _ecPreOpenScreen !== newScr && !isEc2AnnouncementScreen(_ecPreOpenScreen)) {
          event.setNewScreen(_ecPreOpenScreen);
          return;
        }
        // Case 2: Opened on top of an existing screen (e.g. TitleScreen or Pause) -> cancel to stay on it!
        if (event.getCurrentScreen() != null) {
          event.setCanceled(true);
          return;
        }
        // Case 3: Opened with no current screen -> return to gameplay if in a world, or TitleScreen if on main menu!
        var inWorld = false;
        try {
          if (_EcMinecraft != null) {
            var mc = _EcMinecraft.getInstance();
            if (mc != null && mc.level != null) inWorld = true;
          }
        } catch (em) {}
        if (!inWorld && _EcTitleScreen != null) {
          event.setNewScreen(new _EcTitleScreen());
        } else {
          event.setCanceled(true);
        }
      } finally {
        _ecSuppressing = false;
      }
    } catch (err) {
      _ecSuppressing = false;
    } finally {
      _ecPreOpenScreen = null;
    }
  }

  if (_EcScreenOpening != null) {
    if (_EcEventPriority != null) {
      try { NativeEvents.onEvent(_EcEventPriority.HIGHEST, _EcScreenOpening, handleEc2PreOpen); } catch (eh) {}
    }
    var regLowest = false;
    if (_EcEventPriority != null) {
      try {
        NativeEvents.onEvent(_EcEventPriority.LOWEST, _EcScreenOpening, handleEc2Suppress);
        regLowest = true;
      } catch (el) {}
    }
    if (!regLowest) {
      try { NativeEvents.onEvent(_EcScreenOpening, handleEc2Suppress); } catch (en) {}
    }
  }
})();
