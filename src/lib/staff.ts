import type { Business, Service, StaffMember } from "./types";

export function providers(business: Business, service: Service) {
  return (business.staff ?? []).filter(member =>
    member.isActive && (!member.services || member.services.some(item => item.serviceId === service.id))
  );
}

export function serviceFor(service: Service, member?: StaffMember) {
  const custom = member?.services?.find(item => item.serviceId === service.id);
  return {
    ...service,
    price: custom?.price ?? service.price,
    durationMinutes: custom?.durationMinutes ?? service.durationMinutes,
  };
}

export function publicServices(business: Business, services: Service[]) {
  return services.filter(service => service.isActive &&
    (!business.staff?.length || providers(business, service).length > 0));
}

export function serviceQuote(business: Business, service: Service) {
  const options = providers(business, service).map(member => serviceFor(service, member));
  if (!options.length) return { ...service, variable: false };
  const price = Math.min(...options.map(item => item.price));
  const durationMinutes = Math.min(...options.map(item => item.durationMinutes));
  return {
    price, durationMinutes,
    variable: options.some(item => item.price !== price || item.durationMinutes !== durationMinutes),
  };
}
