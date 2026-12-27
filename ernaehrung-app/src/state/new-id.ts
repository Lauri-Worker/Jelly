const part = () => Math.random().toString(36).slice(2, 10);

/** Muss nur auf diesem Gerät und später im Konto eindeutig sein, ist kein Geheimnis. */
export const newId = () => `${Date.now().toString(36)}-${part()}${part()}`;
