package com.krizaka.sovkora.engine.springai.routing;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

import com.krizaka.sovkora.engine.core.domain.model.StepModelUnavailableException;
import com.krizaka.sovkora.engine.core.domain.ports.outbound.ModelEndpointResolver;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class DynamicModelRouterTest {

  @Test
  void missingProviderEndpointAllowsDeclaredStepFallback() {
    var resolver = mock(ModelEndpointResolver.class);
    var proxy = mock(UniversalProxyChatProvider.class);
    when(resolver.resolve("primary")).thenReturn(Optional.empty());

    var router = new DynamicModelRouter(resolver, proxy);
    assertThrows(StepModelUnavailableException.class, () -> router.chatModel("primary"));
    verifyNoInteractions(proxy);
  }
}
