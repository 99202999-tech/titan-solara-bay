mergeInto(LibraryManager.library,{
  StudioOut:function(kind,value,extra){
    if (typeof window !== 'undefined' && window.horizonteSignal)
      window.horizonteSignal(kind,value,extra);
  }
});
