package com.krizaka.sovkora.engine.assets.infrastructure.storage;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.krizaka.sovkora.engine.assets.domain.port.DurableAssetStore;
import java.io.IOException;
import org.junit.jupiter.api.Test;

class DirectoryAssetStoreTest extends DurableAssetStoreContract {

  @Override
  DurableAssetStore store() {
    return new DirectoryAssetStore(work.resolve("store"));
  }

  @Test
  void aKeyCannotClimbOutOfTheStore() throws IOException {
    DurableAssetStore store = store();
    var asset = file("a", "x");
    assertThatThrownBy(() -> store.put("../escape", asset))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
