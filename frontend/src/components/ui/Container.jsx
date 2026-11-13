import React from 'react';
import cn from '../../utils/cn';

export default function Container({
  children,
  className = '',
  as: Component = 'div',
  ...rest
}) {
  return (
    <Component
      className={cn('max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full', className)}
      {...rest}
    >
      {children}
    </Component>
  );
}
