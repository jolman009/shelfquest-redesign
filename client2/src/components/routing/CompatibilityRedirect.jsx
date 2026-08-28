import React, { useEffect, useMemo } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import analyticsService from '../../services/analytics';
import { normalizeRouteTemplate } from '../../services/analyticsContract';

const interpolatePath = (path, params) => Object.entries(params).reduce(
  (resolved, [key, value]) => resolved.replace(`:${key}`, encodeURIComponent(value)),
  path
);

const CompatibilityRedirect = ({ to, preserveSearch = true, preserveHash = true }) => {
  const location = useLocation();
  const params = useParams();

  const destination = useMemo(() => {
    const resolvedTarget = interpolatePath(to, params);
    const [targetPath, targetQuery = ''] = resolvedTarget.split('?');
    const nextSearch = new URLSearchParams(targetQuery);

    if (preserveSearch) {
      const incomingSearch = new URLSearchParams(location.search);
      incomingSearch.forEach((value, key) => {
        if (!nextSearch.has(key)) nextSearch.append(key, value);
      });
    }

    const query = nextSearch.toString();
    return `${targetPath}${query ? `?${query}` : ''}${preserveHash ? location.hash : ''}`;
  }, [location.hash, location.search, params, preserveHash, preserveSearch, to]);

  useEffect(() => {
    analyticsService.trackEvent('route_alias_resolved', {
      category: 'navigation',
      source: 'route_alias',
      route_template: normalizeRouteTemplate(location.pathname),
      destination: normalizeRouteTemplate(destination),
    });
  }, [destination, location.pathname]);

  return <Navigate to={destination} replace />;
};

export default CompatibilityRedirect;
