type StoredSetting = Record<string, unknown>;
export function isOrderSettingEnabled(value: unknown): boolean {
  return value !== false && value !== 'false' && value !== 'off';
}

export function getOrderAvailability(value: unknown) {
  const settings = value && typeof value === 'object' && !Array.isArray(value) ? value as StoredSetting : {};
  const orderingEnabled = isOrderSettingEnabled(settings.ordering_enabled);
  return {
    orderingEnabled,
    deliveryEnabled: orderingEnabled && isOrderSettingEnabled(settings.delivery_enabled),
    pickupEnabled: orderingEnabled && isOrderSettingEnabled(settings.pickup_enabled),
  };
}
