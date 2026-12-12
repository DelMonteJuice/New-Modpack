// Shared server bridge for KubeJS 2101.7.2+ (uses startup global.rpgBridge without assigning to global)
var RpgBridge = (typeof global !== 'undefined' && global.rpgBridge)
  ? global.rpgBridge
  : (typeof RpgBridge !== 'undefined' ? RpgBridge : {
      isRegisteredBoss: null,
      getPlayerEnch: null,
      getMaskType: null,
      isMasked: null,
      getPlayerDamageShare: null,
      isFarmThrottled: null,
      inSplashBurst: false
    });
