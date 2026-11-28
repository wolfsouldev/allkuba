import {useEffect,useState} from 'react';
export function useIsMobile(){const [mobile,set]=useState(false);useEffect(()=>{const media=matchMedia('(max-width: 767px)');const sync=()=>set(media.matches);sync();media.addEventListener('change',sync);return ()=>media.removeEventListener('change',sync)},[]);return mobile}
