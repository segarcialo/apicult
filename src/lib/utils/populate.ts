export function getChildrenPopulate(populate: string[], name: string) {
  return populate.reduce((memo, item) => {
    const [parentPopulate, ...childrenPopulate] = (item || "").split(".");
    const sanitizedChildrenPopulate = childrenPopulate.join(".") || undefined;

    return parentPopulate.trim() === name && sanitizedChildrenPopulate
      ? [...memo, sanitizedChildrenPopulate]
      : memo;
  }, []);
}
