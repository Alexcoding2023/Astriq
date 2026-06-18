let tokenGetter = null;

export function setTokenGetter(fn) {
  tokenGetter = fn;
}

export function getAccessToken() {
  return tokenGetter ? tokenGetter() : Promise.resolve(null);
}
