export const debounce = (callback, delay = 200) => {
  let timeout;

  const wrapped = (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      callback(...args);
    }, delay);
  };

  wrapped.cancel = () => clearTimeout(timeout);

  return wrapped;
};
