import { useTranslation } from "react-i18next";

const es = {
  nav: "Personalización",
  eyebrow: "KODELIA BRANDING",

  title: "Identidad de tu establecimiento",

  description: "Personaliza la experiencia de tus clientes y empleados.",

  name: "Nombre comercial",

  logo: "URL del logotipo",

  logoHint: "Utiliza una dirección HTTPS de una imagen.",

  businessIcon: "Icono predeterminado",

  businessIconHint:
    "Se utiliza cuando no existe un logotipo o no se puede cargar.",

  icons: {
    store: "Genérico",
    coffee: "Cafetería",
    restaurant: "Restaurante",
    burger: "Hamburguesería",
    pizza: "Pizzería",
    bakery: "Panadería",
    icecream: "Heladería",
    bar: "Bar",
  },

  color: "Color principal",

  presets: "Colores sugeridos",

  sloganEs: "Eslogan en español",

  sloganEn: "Eslogan en inglés",

  preview: "Vista previa en tiempo real",

  menu: "Nuestra carta",

  order: "Mi pedido",

  exampleProduct: "Producto de ejemplo",

  save: "Guardar configuración",

  saving: "Guardando...",

  saved: "Identidad visual actualizada correctamente.",

  resetColor: "Restaurar color predeterminado",

  discard: "Descartar cambios",

  error: "No fue posible cargar o guardar la configuración.",

  invalid: "Revisa los datos ingresados.",

  loading: "Cargando identidad empresarial...",

  retry: "Reintentar",

  forbidden: "Solo el administrador global puede editar la marca.",

  note: "Los colores operativos de pedidos y alertas permanecen independientes de la identidad comercial.",
};

const en: typeof es = {
  nav: "Branding",
  eyebrow: "KODELIA BRANDING",

  title: "Your business identity",

  description: "Customize the experience for your customers and employees.",

  name: "Business name",

  logo: "Logo URL",

  logoHint: "Use an HTTPS image address.",

  businessIcon: "Default business icon",

  businessIconHint: "Used when a logo is unavailable or cannot be loaded.",

  icons: {
    store: "General",
    coffee: "Coffee shop",
    restaurant: "Restaurant",
    burger: "Burger shop",
    pizza: "Pizza shop",
    bakery: "Bakery",
    icecream: "Ice cream shop",
    bar: "Bar",
  },

  color: "Primary color",

  presets: "Suggested colors",

  sloganEs: "Spanish slogan",

  sloganEn: "English slogan",

  preview: "Live preview",

  menu: "Our menu",

  order: "My order",

  exampleProduct: "Example product",

  save: "Save configuration",

  saving: "Saving...",

  saved: "Brand identity updated successfully.",

  resetColor: "Restore default color",

  discard: "Discard changes",

  error: "Configuration could not be loaded or saved.",

  invalid: "Check the information provided.",

  loading: "Loading business identity...",

  retry: "Try again",

  forbidden: "Only the organization administrator can edit branding.",

  note: "Order and alert status colors remain independent of your brand identity.",
};

export function useBrandingText() {
  const { i18n } = useTranslation();

  const english = (i18n.resolvedLanguage ?? i18n.language ?? "es").startsWith(
    "en",
  );

  return {
    s: english ? en : es,
    english,
  };
}
